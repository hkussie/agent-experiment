import { CASE_STATUS_LABELS, type Case, type Template } from "./types";

export type DraftConfidence = "draft" | "review_recommended";

export type DraftResult = {
  headline: string;
  body: string;
  confidence: DraftConfidence;
  generatedAt: string;
};

/**
 * A structured case fact. Today it is derived from the seeded `Case` fields;
 * once persistence lands this row comes from
 * `case_facts(id, case_id, field_key, value, source_doc_id, span_start,
 * span_end, confidence, entered_by)` and the ids below become primary keys.
 */
export type LedgerFact = {
  id: string;
  field: string;
  value: string;
  label: string;
};

export type SentenceCitation = {
  sentenceIdx: number;
  factId: string;
  field: string;
  excerpt: string;
};

export type UncitedSentence = {
  sentenceIdx: number;
  reason: string;
};

/** Versioned draft contract: v1 fields are preserved, provenance is additive. */
export type DraftCitationResult = DraftResult & {
  version: 2;
  text: string;
  citations: SentenceCitation[];
  unsupported: UncitedSentence[];
};

/** Roll-out flag. Set NEXT_PUBLIC_CITATION_LEDGER=0 to hide the ledger UI. */
export const CITATION_LEDGER_ENABLED = process.env.NEXT_PUBLIC_CITATION_LEDGER !== "0";

const CONFIDENCE_BY_CATEGORY: Record<Case["category"], DraftConfidence> = {
  benefits: "draft",
  insurance: "review_recommended",
  medical_billing: "draft",
  immigration: "review_recommended",
};

export function fillTemplate(template: Template, c: Case): string {
  const missing = c.checklist.filter((i) => !i.done);
  return template.body
    .replace("{{applicant}}", c.applicant)
    .replace("{{title}}", c.title)
    .replace("{{denial}}", missing[0]?.label ?? "prior denial on record")
    .replace(
      "{{evidence}}",
      c.checklist.filter((i) => i.done).map((i) => `- ${i.label}: provided`).join("\n") ||
        "- pending document collection",
    )
    .replace(
      "{{outcome}}",
      missing.length === 0
        ? "approval for continued benefits"
        : `conditional review pending ${missing.length} outstanding item(s)`,
    );
}

/** Deterministic fact derivation; future home: `src/lib/case-facts.ts`. */
export function deriveCaseFacts(c: Case): LedgerFact[] {
  const facts: LedgerFact[] = [
    { id: `${c.id}:applicant`, field: "applicant", value: c.applicant, label: "Applicant name" },
    { id: `${c.id}:title`, field: "title", value: c.title, label: "Case title" },
    {
      id: `${c.id}:status`,
      field: "status",
      value: CASE_STATUS_LABELS[c.status],
      label: "Case status",
    },
    { id: `${c.id}:created_at`, field: "created_at", value: c.createdAt, label: "Opened on" },
  ];
  c.checklist.forEach((item, i) => {
    facts.push({
      id: `${c.id}:checklist.${i}`,
      field: `checklist.${i}`,
      value: item.label,
      label: item.done ? `${item.label} (collected)` : `${item.label} (outstanding)`,
    });
  });
  return facts;
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+/)
    .flatMap((line) => line.match(/[^.!?]+[.!?]*/g) ?? [])
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** Attach each sentence to the first case fact it quotes; others become gaps. */
export function citeSentences(
  text: string,
  facts: LedgerFact[],
): { citations: SentenceCitation[]; unsupported: UncitedSentence[] } {
  const citations: SentenceCitation[] = [];
  const unsupported: UncitedSentence[] = [];
  splitSentences(text).forEach((sentence, sentenceIdx) => {
    const haystack = sentence.toLowerCase();
    const fact = facts.find((f) => f.value.length >= 3 && haystack.includes(f.value.toLowerCase()));
    if (fact) {
      citations.push({ sentenceIdx, factId: fact.id, field: fact.field, excerpt: sentence });
    } else {
      unsupported.push({
        sentenceIdx,
        reason: "No structured case fact supports this sentence — verify before sending.",
      });
    }
  });
  return { citations, unsupported };
}

export async function generateCitedDraft(
  c: Case,
  templates: Template[],
): Promise<DraftCitationResult> {
  const template = templates.find((t) => t.category === c.category) ?? templates[0];
  const text = fillTemplate(template, c);
  const { citations, unsupported } = citeSentences(text, deriveCaseFacts(c));
  await new Promise((r) => setTimeout(r, 400));
  return {
    version: 2,
    headline: `${template.name} — draft`,
    text,
    body: text,
    confidence: CONFIDENCE_BY_CATEGORY[c.category],
    generatedAt: new Date().toISOString(),
    citations,
    unsupported,
  };
}

/**
 * v1-compatible entry point: the legacy fields are unchanged, and the citation
 * ledger (version/text/citations/unsupported) rides along on the same object so
 * the copilot panel can render provenance instead of dropping it.
 */
export async function generateDraft(
  c: Case,
  templates: Template[],
): Promise<DraftCitationResult> {
  return generateCitedDraft(c, templates);
}
