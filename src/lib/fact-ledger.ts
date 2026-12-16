// Fact ledger + draft audit trail behind the copilot.
//
// PERSISTENCE (mock arrays for now, same shape as lib/data.ts — swap is adapter-only):
//   facts(id uuid pk, case_id text fk->cases, source_doc_id text, page_span text,
//         quote text, extracted_by text, confidence numeric, verified_by text null)
//   draft_versions(id uuid pk, case_id text fk->cases, model text, prompt_hash text,
//         sentences jsonb, unsourced_spans jsonb, reviewer_edit_distance int,
//         created_at timestamptz) with index (case_id, created_at desc)
//
// AUTH REQUIRED: `verifiedBy` + currentReviewer() are a fake session helper.
// No auth provider exists in the scaffold, so nothing is verifiable and no draft
// is ever submittable. Drafts stay proposals (ARCHITECTURE.md invariant #1).

export type Fact = {
  id: string;
  caseId: string;
  sourceDocId: string;
  pageSpan: string;
  quote: string;
  extractedBy: string;
  confidence: number;
  verifiedBy?: string;
};

export type DraftSentence = { text: string; citations: string[] };

export type DraftVersion = {
  id: string;
  caseId: string;
  model: string;
  promptHash: string;
  sentences: DraftSentence[];
  unsourcedSpans: string[];
  reviewerEditDistance: number;
  createdAt: string;
};

export type Reviewer = { id: string; name: string; role: string; authenticated: boolean };

export const LEDGER_MODEL = "ollama/llama3.1:8b";

/** Fake session helper. Real auth required before any verification is trusted. */
export function currentReviewer(): Reviewer {
  return { id: "reviewer-stub-1", name: "Dana Whitfield", role: "caseworker", authenticated: false };
}

export const FACT_LEDGER: Fact[] = [
  { id: "f-1042-1", caseId: "case-1042", sourceDocId: "paystubs-2026-11.pdf", pageSpan: "p.1", quote: "Gross monthly wages: $2,140.00", extractedBy: "ocr+llm", confidence: 0.97, verifiedBy: "reviewer-stub-1" },
  { id: "f-1042-2", caseId: "case-1042", sourceDocId: "intake-call-2026-11-24.m4a", pageSpan: "00:04:12", quote: "Applicant states she has lived at 214 Cedar Ave since March 2024.", extractedBy: "transcript+llm", confidence: 0.88 },
  { id: "f-1042-3", caseId: "case-1042", sourceDocId: "lease-2024.pdf", pageSpan: "p.2", quote: "Lease term 2024-03-01 to 2025-02-28; tenant Maya Johnson.", extractedBy: "ocr+llm", confidence: 0.93 },
  { id: "f-1043-1", caseId: "case-1043", sourceDocId: "denial-letter-88-2091.pdf", pageSpan: "p.1", quote: "Exclusion 7.2 excludes coverage for maintenance-phase physical therapy.", extractedBy: "ocr+llm", confidence: 0.99 },
  { id: "f-1043-2", caseId: "case-1043", sourceDocId: "pt-notes-2026-11.pdf", pageSpan: "p.3", quote: "Patient demonstrates 15-degree improvement in flexion after six sessions.", extractedBy: "ocr+llm", confidence: 0.91 },
  { id: "f-1044-1", caseId: "case-1044", sourceDocId: "remit-4471.pdf", pageSpan: "p.1", quote: "Claim rejected: modifier 54 not supported by operative report.", extractedBy: "ocr+llm", confidence: 0.96, verifiedBy: "reviewer-stub-1" },
  { id: "f-1044-2", caseId: "case-1044", sourceDocId: "batch-4471.csv", pageSpan: "row 118", quote: "Proc 97110 billed with modifier 54 on 2026-11-19.", extractedBy: "parser", confidence: 0.94 },
  { id: "f-1045-1", caseId: "case-1045", sourceDocId: "marriage-cert.pdf", pageSpan: "p.1", quote: "Marriage certificate issued 2025-06-14; certified translation pending.", extractedBy: "ocr+llm", confidence: 0.85 },
  { id: "f-1045-2", caseId: "case-1045", sourceDocId: "i485-draft.pdf", pageSpan: "p.4", quote: "Applicant Ama Osei, adjustment of status, family-based petition.", extractedBy: "ocr+llm", confidence: 0.92 },
];

export const DRAFT_VERSIONS: DraftVersion[] = [
  {
    id: "dv-0001",
    caseId: "case-1042",
    model: LEDGER_MODEL,
    promptHash: "sha256:seed0001",
    sentences: [
      { text: "Gross monthly wages of $2,140.00 were reported for the re-check window.", citations: ["f-1042-1"] },
      { text: "Applicant attests to residency at 214 Cedar Ave since March 2024.", citations: ["f-1042-2", "f-1042-3"] },
    ],
    unsourcedSpans: ["Applicant is likely eligible for continued benefits."],
    reviewerEditDistance: 0,
    createdAt: "2026-12-01T15:04:00.000Z",
  },
];

export function factsForCase(caseId: string): Fact[] {
  return FACT_LEDGER.filter((f) => f.caseId === caseId);
}

export function factById(id: string): Fact | undefined {
  return FACT_LEDGER.find((f) => f.id === id);
}

export function draftVersionsForCase(caseId: string): DraftVersion[] {
  return DRAFT_VERSIONS.filter((d) => d.caseId === caseId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Append-only: mirrors an INSERT into draft_versions. Never rewrites history. */
export function recordDraftVersion(draft: Omit<DraftVersion, "id" | "createdAt" | "reviewerEditDistance">): DraftVersion {
  const stored: DraftVersion = {
    ...draft,
    id: `dv-${String(DRAFT_VERSIONS.length + 1).padStart(4, "0")}`,
    reviewerEditDistance: 0,
    createdAt: new Date().toISOString(),
  };
  DRAFT_VERSIONS.push(stored);
  return stored;
}

/** A draft is never submittable from the copilot: review + auth are required. */
export function isSubmittable(_draft: DraftVersion): false {
  return false;
}
