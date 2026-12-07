import { NextResponse } from "next/server";

import {
  POLICY_DIFFS,
  POLICY_VERSIONS,
  computeImpacts,
  diffPolicyTexts,
} from "@/lib/policy";
import type { PolicyDiff, PolicyVersion } from "@/lib/policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Synchronous ingest cap. Real PDF parsing / long-document diffing belongs in a
 * worker+queue (out of scope for codegen); until then the UI shows a "processing"
 * state and this route rejects oversized uploads instead of blocking the server.
 */
const MAX_DOC_CHARS = 200_000;

type IngestBody = {
  payerId?: unknown;
  docTitle?: unknown;
  effectiveDate?: unknown;
  supersedesId?: unknown;
  text?: unknown;
};

const asText = (value: unknown): string =>
  typeof value === "string" ? value.trim() : "";

/**
 * GET — composed read DTO for the Policy Drift Radar page.
 * Client components never import lib/data.ts or lib/policy.ts seeds; they call this.
 * Future storage: policy_versions(id, payer_id, doc_title, effective_date,
 * supersedes_id, raw_text, ingested_at), policy_diffs(id, from_version_id,
 * to_version_id, change_type, cpt_code, field, old_value, new_value, confidence)
 * and the derived join case_policy_impact(case_id, diff_id, status).
 */
export async function GET() {
  const impacts = computeImpacts(POLICY_DIFFS);
  return NextResponse.json({
    persisted: true,
    versions: POLICY_VERSIONS,
    diffs: POLICY_DIFFS,
    impacts,
    notice:
      "Impacts are derived server-side from open cases; each one is a proposal for a human reviewer.",
  });
}

/**
 * POST — diff an uploaded payer document against the version it supersedes.
 * Proposal only: nothing is persisted and no case is mutated (human-in-the-loop).
 * Once a queue exists, this handler enqueues extraction and returns a job id.
 */
export async function POST(request: Request) {
  let raw: IngestBody;
  try {
    raw = (await request.json()) as IngestBody;
  } catch {
    return NextResponse.json({ error: "Body must be JSON." }, { status: 400 });
  }

  const payerId = asText(raw.payerId);
  const docTitle = asText(raw.docTitle);
  const effectiveDate = asText(raw.effectiveDate);
  const supersedesId = asText(raw.supersedesId);
  const text = typeof raw.text === "string" ? raw.text : "";

  if (!payerId || !docTitle || !effectiveDate || !supersedesId) {
    return NextResponse.json(
      { error: "payerId, docTitle, effectiveDate and supersedesId are required." },
      { status: 400 },
    );
  }

  if (!text.trim()) {
    return NextResponse.json({ error: "Document text is empty." }, { status: 400 });
  }

  if (text.length > MAX_DOC_CHARS) {
    return NextResponse.json(
      {
        code: "document_too_large",
        error: `Document exceeds the ${MAX_DOC_CHARS.toLocaleString()} character synchronous cap. Large documents need the ingest queue (not yet built).`,
      },
      { status: 413 },
    );
  }

  const previous = POLICY_VERSIONS.find((version) => version.id === supersedesId);

  if (!previous) {
    return NextResponse.json(
      { error: `Unknown baseline version "${supersedesId}".` },
      { status: 404 },
    );
  }

  if (previous.payerId !== payerId) {
    return NextResponse.json(
      { error: `Baseline version "${supersedesId}" belongs to a different payer.` },
      { status: 409 },
    );
  }

  // Transient, unsaved version object so the diff helper can compare like-for-like.
  const proposedVersion: PolicyVersion = {
    id: "pending-review",
    payerId,
    docTitle,
    effectiveDate,
    supersedesId: previous.id,
    rawText: text,
    ingestedAt: new Date().toISOString(),
  };

  const proposed: PolicyDiff[] = diffPolicyTexts(previous, proposedVersion).map(
    (change, index) => ({
      ...change,
      id: `proposed-${index + 1}`,
      fromVersionId: previous.id,
      toVersionId: proposedVersion.id,
    }),
  );

  const impacts = computeImpacts(proposed);

  return NextResponse.json(
    {
      persisted: false,
      message:
        "Proposal only — nothing was written. A human reviewer must accept the diff before any case is flagged.",
      candidate: { payerId, docTitle, effectiveDate, supersedesId: previous.id },
      proposedVersionId: proposedVersion.id,
      diff: proposed[0] ?? null,
      diffs: proposed,
      impacts,
    },
    { status: 200 },
  );
}
