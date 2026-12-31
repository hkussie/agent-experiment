import type { Case } from "@/lib/types";

/**
 * Provenance layer for the Citation Ledger copilot.
 *
 * Every sentence a draft emits must be traceable to a structured case fact, so the
 * copilot contract is (text, citations[], unsupported[]). Today those facts are derived
 * deterministically from the `Case` fields that `src/lib/data.ts` already exports — no
 * component reads seed data directly, and nothing new is scattered into the UI.
 *
 * Future storage shape (this module becomes a thin reader over it; consumers do not change):
 *   case_facts(id text pk, case_id text fk -> cases, field_key text, value text,
 *              source_doc_id text fk -> documents null, span_start int, span_end int,
 *              confidence numeric, entered_by text, created_at timestamptz)
 *   drafts(id text pk, case_id text fk -> cases, model text, text text, created_at timestamptz)
 *   draft_citations(draft_id text fk -> drafts, sentence_idx int,
 *                   fact_id text fk -> case_facts, primary key (draft_id, sentence_idx))
 *
 * Migration path: once case_facts is real, `Case` gains `facts: CaseFact[]`,
 * `src/lib/data.ts` exports FACTS seeded for the four existing cases, and
 * `deriveCaseFacts()` below is replaced by a lookup — same ids, same field keys.
 * Extracting facts from uploaded PDFs (span_start/span_end) is a background/queue
 * concern and stays out of scope for codegen.
 */
export type CaseFact = {
  /** Stable synthetic id, e.g. "case-1042:applicant" or "case-1042:checklist.2". */
  id: string;
  caseId: string;
  /** Dotted field key: "applicant" | "checklist.2" | ... */
  fieldKey: string;
  value: string;
  sourceDocId: string | null;
  spanStart: number | null;
  spanEnd: number | null;
  confidence: number;
  enteredBy: string;
};

/** Documented storage target for this derived state, surfaced for architecture notes. */
export const CASE_FACTS_STORAGE_NOTE =
  "case_facts(id, case_id, field_key, value, source_doc_id, span_start, span_end, confidence, entered_by, created_at) + drafts/draft_citations";

const SEED_ENTERED_BY = "seed:case-facts";
const STRUCTURED_CONFIDENCE = 1;
const SUMMARY_CONFIDENCE = 0.95;
const CHECKLIST_CONFIDENCE = 0.9;

function fact(
  caseId: string,
  fieldKey: string,
  value: string,
  confidence: number,
): CaseFact {
  return {
    id: `${caseId}:${fieldKey}`,
    caseId,
    fieldKey,
    value,
    sourceDocId: null,
    spanStart: null,
    spanEnd: null,
    confidence,
    enteredBy: SEED_ENTERED_BY,
  };
}

/** Deterministic derivation of the facts a draft may cite for one case. */
export function deriveCaseFacts(c: Case): CaseFact[] {
  const facts: CaseFact[] = [
    fact(c.id, "applicant", c.applicant, STRUCTURED_CONFIDENCE),
    fact(c.id, "title", c.title, STRUCTURED_CONFIDENCE),
    fact(c.id, "status", c.status, STRUCTURED_CONFIDENCE),
    fact(c.id, "createdAt", c.createdAt, STRUCTURED_CONFIDENCE),
    fact(c.id, "summary", c.summary, SUMMARY_CONFIDENCE),
  ];

  c.checklist.forEach((item, index) => {
    facts.push(
      fact(
        c.id,
        `checklist.${index}`,
        `${item.label} — ${item.done ? "on file" : "outstanding"}`,
        CHECKLIST_CONFIDENCE,
      ),
    );
  });

  return facts;
}

/** Lookup table keyed by fact id, the same key draft_citations will persist. */
export function toFactIndex(facts: CaseFact[]): Record<string, CaseFact> {
  const index: Record<string, CaseFact> = {};
  for (const f of facts) index[f.id] = f;
  return index;
}

export function findFact(facts: CaseFact[], factId: string): CaseFact | undefined {
  return facts.find((f) => f.id === factId);
}

/** Short human-readable label for a citation chip in the copilot panel. */
export function factLabel(f: CaseFact): string {
  return f.fieldKey.replace(/^checklist\.(\d+)$/, "checklist item $1");
}

export function isOutstanding(f: CaseFact): boolean {
  return f.fieldKey.startsWith("checklist.") && f.value.endsWith("outstanding");
}
