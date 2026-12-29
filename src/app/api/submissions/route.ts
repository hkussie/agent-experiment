/**
 * POST /api/submissions        — record per-field human approval intent for a filing
 * GET  /api/submissions?caseId= — derived field spec + submission status timeline
 *
 * This route never executes automation (architectural invariant #1: drafts are
 * proposals, nothing is auto-submitted). A submission may only reach `approved`
 * once every field in the spec carries a recorded approval; the
 * `running` → `confirmed` transition needs a long-lived browser worker outside
 * Next.js (queue-required) plus portal credentials in an envelope-encrypted
 * vault (auth required). Both are flagged, not generated.
 *
 * Storage is behind src/lib/submissions.ts (module-scoped Map today; swap the
 * function bodies for a Prisma/pg adapter later — submissions,
 * submission_approvals unique on (submission_id, field_key), append-only
 * audit_events). This handler must never import storage internals.
 *
 * Contract from "@/lib/submissions":
 *   deriveFieldSpec(c: Case): { fieldKey; label; value }[]
 *   createSubmission(input: { caseId; portalId?; approvals?: { fieldKey; userId; at? }[] })
 *     : { ok: true; submission } | { ok: false; error: "unknown_case"; missingFields }
 *   listSubmissions(caseId: string): Submission[]
 */
import { NextResponse } from "next/server";
import { CASES } from "@/lib/data";
import { createSubmission, deriveFieldSpec, listSubmissions } from "@/lib/submissions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const AUTOMATION_NOTICE = {
  enabled: false,
  reason:
    "Queue-required: portal automation runs in a long-lived worker outside Next.js and is disabled in this scaffold.",
};

type ApprovalInput = { fieldKey: string; userId: string };

function readFieldKey(value: unknown): string | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = (value as Record<string, unknown>).fieldKey;
  return typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : null;
}

function readUserId(value: unknown): string | null {
  if (typeof value !== "object" || value === null) return null;
  const raw = (value as Record<string, unknown>).userId;
  if (raw === undefined) return "demo-analyst"; // fake session helper — auth required before this is real
  return typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : null;
}

export async function GET(request: Request) {
  const caseId = new URL(request.url).searchParams.get("caseId");
  if (!caseId) {
    return NextResponse.json({ error: "caseId query parameter is required" }, { status: 400 });
  }

  const record = CASES.find((c) => c.id === caseId);
  if (!record) {
    return NextResponse.json({ error: `Unknown case: ${caseId}` }, { status: 404 });
  }

  return NextResponse.json({
    caseId,
    fieldSpec: deriveFieldSpec(record),
    submissions: listSubmissions(caseId),
    automation: AUTOMATION_NOTICE,
  });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
  }
  if (typeof payload !== "object" || payload === null) {
    return NextResponse.json({ error: "Request body must be an object" }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const caseId = typeof body.caseId === "string" ? body.caseId : null;
  if (!caseId) {
    return NextResponse.json({ error: "caseId is required" }, { status: 400 });
  }

  const record = CASES.find((c) => c.id === caseId);
  if (!record) {
    return NextResponse.json({ error: `Unknown case: ${caseId}` }, { status: 404 });
  }

  const fieldSpec = deriveFieldSpec(record);
  const specKeys = fieldSpec.map((f) => f.fieldKey);

  const rawApprovals = body.approvals;
  if (rawApprovals !== undefined && !Array.isArray(rawApprovals)) {
    return NextResponse.json({ error: "approvals must be an array" }, { status: 400 });
  }

  const approvals: ApprovalInput[] = [];
  const seen = new Set<string>();
  for (const entry of (rawApprovals as unknown[] | undefined) ?? []) {
    const fieldKey = readFieldKey(entry);
    const userId = readUserId(entry);
    if (!fieldKey || !userId) {
      return NextResponse.json(
        { error: "Each approval needs a non-empty fieldKey and userId" },
        { status: 422 },
      );
    }
    if (!specKeys.includes(fieldKey)) {
      return NextResponse.json({ error: `Unknown field: ${fieldKey}` }, { status: 422 });
    }
    if (seen.has(fieldKey)) {
      return NextResponse.json({ error: `Field approved twice: ${fieldKey}` }, { status: 422 });
    }
    seen.add(fieldKey);
    approvals.push({ fieldKey, userId });
  }

  const portalId =
    typeof body.portalId === "string" && body.portalId.trim().length > 0
      ? body.portalId.trim()
      : undefined;

  const result = createSubmission({ caseId, portalId, approvals });
  if (!result.ok) {
    return NextResponse.json({ error: `Unknown case: ${caseId}` }, { status: 404 });
  }

  const missingFields = specKeys.filter((key) => !seen.has(key));

  return NextResponse.json(
    {
      submission: result.submission,
      missingFields,
      automation: AUTOMATION_NOTICE,
      nextAction:
        missingFields.length === 0
          ? "All fields signed off. Submission stays queued until the automation worker ships; a human must still release it."
          : `${missingFields.length} field(s) still need human sign-off before this filing can be queued.`,
    },
    { status: 201 },
  );
}
