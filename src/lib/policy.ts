import type { Case } from "./types";

/**
 * Policy Drift Guard — immutable policy-version snapshots plus append-only
 * draft citation pins. A pin records the exact policy edition a draft sentence
 * was derived from, so a mid-case policy update can never rewrite history.
 *
 * FUTURE STORAGE SHAPE (ingestion is a background job, out of scope here):
 *   policy_version(id text pk, payer text, policy_no text, edition text,
 *                  effective_from date, effective_to date null, source_url text,
 *                  content_hash text, supersedes_id text null -> policy_version(id))
 *   draft_citation(draft_id text, sentence_idx int,
 *                  policy_version_id text -> policy_version(id),
 *                  span_start int, span_end int,
 *                  primary key (draft_id, sentence_idx))
 *   revalidation_event(id serial, draft_id text, from_version_id text,
 *                      to_version_id text, verdict text, created_at timestamptz)
 * Rows are insert-only: a revised edition inserts a new row that points back
 * through supersedes_id and closes the old row's effective_to. Migration path:
 * replace the arrays below with a database adapter behind these same exports
 * (CASES/TEMPLATES in lib/data.ts keep their current import surface); tenant
 * scoping on policy_version/draft_citation lands with the real auth PR.
 */

export type PolicyVersion = {
  id: string;
  payer: string;
  policy_no: string;
  edition: string;
  effective_from: string;
  effective_to: string | null;
  source_url: string;
  content_hash: string;
  supersedes_id: string | null;
};

export type DraftCitation = {
  draft_id: string;
  sentence_idx: number;
  policy_version_id: string;
  span_start: number;
  span_end: number;
};

export type RevalidationVerdict = "still_valid" | "superseded" | "needs_rewrite";

export type RevalidationEvent = {
  draft_id: string;
  from_version_id: string;
  to_version_id: string;
  verdict: RevalidationVerdict;
  created_at: string;
};

export const POLICY_VERSIONS: PolicyVersion[] = [
  {
    id: "pv-benefits-2024",
    payer: "County of Alameda (SNAP / Medi-Cal)",
    policy_no: "SNAP-6MO",
    edition: "2024.1",
    effective_from: "2024-01-01",
    effective_to: "2026-11-30",
    source_url: "https://example.gov/policy/snap-6mo-2024.1.pdf",
    content_hash: "sha256:6f2a1c9d",
    supersedes_id: null,
  },
  {
    id: "pv-benefits-2026",
    payer: "County of Alameda (SNAP / Medi-Cal)",
    policy_no: "SNAP-6MO",
    edition: "2026.1",
    effective_from: "2026-12-01",
    effective_to: null,
    source_url: "https://example.gov/policy/snap-6mo-2026.1.pdf",
    content_hash: "sha256:b41e7d02",
    supersedes_id: "pv-benefits-2024",
  },
  {
    id: "pv-insurance-88",
    payer: "BlueShield Holdings",
    policy_no: "88-2091",
    edition: "E-7.2",
    effective_from: "2025-07-01",
    effective_to: null,
    source_url: "https://example.org/payer/88-2091-e72.pdf",
    content_hash: "sha256:1ad93f55",
    supersedes_id: null,
  },
  {
    id: "pv-billing-mod54",
    payer: "CMS / Noridian MAC",
    policy_no: "MOD-54",
    edition: "2026.2",
    effective_from: "2026-10-01",
    effective_to: null,
    source_url: "https://example.org/mac/mod-54-2026.2.pdf",
    content_hash: "sha256:77c0e9ab",
    supersedes_id: null,
  },
  {
    id: "pv-immigration-i485",
    payer: "USCIS",
    policy_no: "I-485",
    edition: "2026-04",
    effective_from: "2026-04-01",
    effective_to: null,
    source_url: "https://example.gov/uscis/i-485-2026-04.pdf",
    content_hash: "sha256:e3b8d014",
    supersedes_id: null,
  },
];

const CURRENT_VERSION_BY_CATEGORY: Record<Case["category"], string> = {
  benefits: "pv-benefits-2026",
  insurance: "pv-insurance-88",
  medical_billing: "pv-billing-mod54",
  immigration: "pv-immigration-i485",
};

export function currentPolicyVersion(category: Case["category"]): PolicyVersion {
  const id = CURRENT_VERSION_BY_CATEGORY[category];
  return POLICY_VERSIONS.find((v) => v.id === id) ?? POLICY_VERSIONS[0];
}

export function policyVersionById(id: string): PolicyVersion | undefined {
  return POLICY_VERSIONS.find((v) => v.id === id);
}

/** The edition that replaced `id`, if any — the drift signal for a pin. */
export function supersededBy(id: string): PolicyVersion | undefined {
  return POLICY_VERSIONS.find((v) => v.supersedes_id === id);
}

export type Sentence = { text: string; start: number; end: number };

export function splitSentences(body: string): Sentence[] {
  const out: Sentence[] = [];
  const re = /[^.!?\n]+[.!?]*/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(body)) !== null) {
    const trimmed = match[0].trim();
    if (!trimmed) continue;
    const start = match.index + (match[0].length - match[0].trimStart().length);
    out.push({ text: trimmed, start, end: start + trimmed.length });
  }
  return out;
}

/** Pin every sentence of a freshly generated body to the current edition. */
export function buildCitations(
  draftId: string,
  category: Case["category"],
  body: string,
): DraftCitation[] {
  const version = currentPolicyVersion(category);
  return splitSentences(body).map((s, idx) => ({
    draft_id: draftId,
    sentence_idx: idx,
    policy_version_id: version.id,
    span_start: s.start,
    span_end: s.end,
  }));
}

/** Historical pins, kept append-only. Used to demo a mid-case supersession. */
export const SEED_DRIFT_DRAFT_ID = "draft-case-1042-2026-11-20";

export const DRAFT_CITATIONS: DraftCitation[] = [
  { draft_id: SEED_DRIFT_DRAFT_ID, sentence_idx: 0, policy_version_id: "pv-benefits-2024", span_start: 0, span_end: 27 },
  { draft_id: SEED_DRIFT_DRAFT_ID, sentence_idx: 1, policy_version_id: "pv-benefits-2024", span_start: 28, span_end: 61 },
];

export const REVALIDATION_EVENTS: RevalidationEvent[] = [
  {
    draft_id: SEED_DRIFT_DRAFT_ID,
    from_version_id: "pv-benefits-2024",
    to_version_id: "pv-benefits-2026",
    verdict: "superseded",
    created_at: "2026-12-01T08:15:00.000Z",
  },
];

export function citationsForDraft(draftId: string): DraftCitation[] {
  return DRAFT_CITATIONS.filter((c) => c.draft_id === draftId);
}

export function revalidationsForDraft(draftId: string): RevalidationEvent[] {
  return REVALIDATION_EVENTS.filter((e) => e.draft_id === draftId);
}

export type PinStatus = "current" | "superseded" | "unpinned";

export function pinStatus(citation: DraftCitation): PinStatus {
  if (!policyVersionById(citation.policy_version_id)) return "unpinned";
  return supersededBy(citation.policy_version_id) ? "superseded" : "current";
}
