import { NextResponse } from "next/server";
import { CASES } from "@/lib/data";
import { getEditionById } from "@/lib/formEditions";
import { validateFiling } from "@/lib/validation";

/**
 * POST /api/filing/validate
 *
 * Read-only edition-drift check for an already-pinned filing. The caller must supply
 * the pinnedEditionId: this route never resolves "the current edition" on its own, so a
 * packet that has already been filed stays reproducible after an edition is superseded.
 *
 * Findings are proposals for a human reviewer. Nothing here mutates a case, corrects a
 * value, or submits anything to an agency.
 */

type RawBody = {
  caseId?: unknown;
  formId?: unknown;
  pinnedEditionId?: unknown;
  values?: unknown;
  feePaid?: unknown;
};

const MAX_VALUES = 200;

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function asValues(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (Object.keys(out).length >= MAX_VALUES) break;
    if (typeof entry === "string") out[key] = entry;
  }
  return out;
}

function asFeePaid(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

export async function POST(request: Request) {
  let raw: RawBody;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return NextResponse.json({ error: "Body must be a JSON object." }, { status: 400 });
    }
    raw = parsed as RawBody;
  } catch {
    return NextResponse.json({ error: "Body must be valid JSON." }, { status: 400 });
  }

  const caseId = asString(raw.caseId);
  const formId = asString(raw.formId);
  const pinnedEditionId = asString(raw.pinnedEditionId);

  if (!caseId) {
    return NextResponse.json({ error: "caseId is required." }, { status: 400 });
  }
  if (!formId) {
    return NextResponse.json({ error: "formId is required." }, { status: 400 });
  }
  if (!pinnedEditionId) {
    return NextResponse.json(
      {
        error:
          "pinnedEditionId is required — a filing is checked against the edition it was pinned to, never against the current one.",
      },
      { status: 400 },
    );
  }

  const record = CASES.find((c) => c.id === caseId);
  if (!record) {
    return NextResponse.json({ error: `Unknown case: ${caseId}` }, { status: 404 });
  }

  const edition = getEditionById(pinnedEditionId);
  if (!edition) {
    return NextResponse.json(
      { error: `Unknown pinnedEditionId: ${pinnedEditionId}` },
      { status: 404 },
    );
  }
  if (edition.formId !== formId) {
    return NextResponse.json(
      {
        error: `Edition ${pinnedEditionId} belongs to ${edition.formId}, not ${formId}.`,
      },
      { status: 400 },
    );
  }

  const values: Record<string, unknown> = { ...asValues(raw.values) };
  const feePaid = asFeePaid(raw.feePaid);
  if (feePaid !== undefined) values.feePaid = feePaid;

  const validation = validateFiling(record, edition, values);

  return NextResponse.json({
    caseId: record.id,
    applicant: record.applicant,
    formId,
    pinnedEditionId,
    validation,
    note: "Findings are proposals for a human reviewer; nothing is auto-corrected or submitted.",
  });
}

export function GET() {
  return NextResponse.json(
    { error: "Use POST with { caseId, formId, pinnedEditionId, values, feePaid? }." },
    { status: 405 },
  );
}
