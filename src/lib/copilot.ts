import type { Case, Template } from "./types";

/**
 * Ledger-constrained drafting. Every sentence in a draft must cite at least one
 * Fact; sentences the ledger cannot back are returned in `unsourcedSpans` and
 * rendered flagged in the UI — never silently invented, never submittable
 * (ARCHITECTURE.md invariant #1: drafts are proposals).
 *
 * Storage shape (future, to live behind src/lib/data.ts): `facts(id uuid pk,
 * case_id text fk -> cases, source_doc_id text, page_span text, quote text,
 * extracted_by text, confidence numeric, verified_by text null)`.
 * buildFactLedger() is the deterministic stand-in extractor until that table
 * exists; the swap is adapter-only, no component changes.
 *
 * The real Ollama call belongs in src/app/api/copilot/route.ts (server-only,
 * key from env). This module stays async-shaped so CopilotPanel can later POST
 * to that route without changing props, and it never reads lib/data.ts.
 */
export type FactId = string;

export type Fact = {
  id: FactId;
  caseId: string;
  sourceDocId: string;
  pageSpan: string;
  quote: string;
  extractedBy: "intake_form" | "analyst_note" | "checklist";
  confidence: number;
  verifiedBy?: string;
};

export type DraftSentence = { text: string; citations: FactId[] };

export type DraftResult = {
  headline: string;
  body: string;
  confidence: "draft" | "review_recommended";
  generatedAt: string;
  sentences: DraftSentence[];
  unsourcedSpans: DraftSentence[];
  submittable: false;
};

const CITATION_FLOOR = 0.6;

const CONFIDENCE_BY_CATEGORY: Record<Case["category"], DraftResult["confidence"]> = {
  benefits: "draft",
  insurance: "review_recommended",
  medical_billing: "draft",
  immigration: "review_recommended",
};

const slug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const factIdFor = (caseId: string, label: string): FactId => `${caseId}-doc-${slug(label)}`;

/** Deterministic stand-in for document extraction; see schema note above. */
export function buildFactLedger(c: Case): Fact[] {
  const facts: Fact[] = [
    {
      id: `${c.id}-applicant`,
      caseId: c.id,
      sourceDocId: "intake-form.pdf",
      pageSpan: "p.1",
      quote: c.applicant,
      extractedBy: "intake_form",
      confidence: 0.97,
    },
    {
      id: `${c.id}-title`,
      caseId: c.id,
      sourceDocId: "intake-form.pdf",
      pageSpan: "p.1",
      quote: c.title,
      extractedBy: "intake_form",
      confidence: 0.95,
    },
    {
      id: `${c.id}-summary`,
      caseId: c.id,
      sourceDocId: "intake-notes.pdf",
      pageSpan: "pp.1-2",
      quote: c.summary,
      extractedBy: "analyst_note",
      confidence: 0.82,
    },
  ];
  for (const item of c.checklist) {
    facts.push({
      id: factIdFor(c.id, item.label),
      caseId: c.id,
      sourceDocId: item.done ? `${slug(item.label)}.pdf` : "pending",
      pageSpan: item.done ? "p.2" : "n/a",
      quote: item.label,
      extractedBy: "checklist",
      confidence: item.done ? 0.9 : 0.4,
    });
  }
  return facts;
}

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

export async function generateDraft(
  c: Case,
  templates: Template[],
  ledger: Fact[] = buildFactLedger(c),
): Promise<DraftResult> {
  const template = templates.find((t) => t.category === c.category) ?? templates[0];
  const byId = new Map<FactId, Fact>(ledger.map((f): [FactId, Fact] => [f.id, f]));
  const cite = (...ids: FactId[]): FactId[] =>
    ids.filter((id) => (byId.get(id)?.confidence ?? 0) >= CITATION_FLOOR);

  const done = c.checklist.filter((i) => i.done);
  const missing = c.checklist.filter((i) => !i.done);
  const doneIds = done.map((i) => factIdFor(c.id, i.label));

  const candidates: DraftSentence[] = [
    { text: `Re: ${c.title}`, citations: cite(`${c.id}-title`) },
    { text: `Applicant: ${c.applicant}.`, citations: cite(`${c.id}-applicant`) },
    {
      text: done.length
        ? `Evidence on file: ${done.map((i) => i.label).join("; ")}.`
        : "Evidence on file: none collected yet.",
      citations: cite(...doneIds),
    },
    {
      text: `Proposed determination: ${
        missing.length === 0
          ? "approval for continued benefits"
          : `conditional review pending ${missing.length} outstanding item(s)`
      }.`,
      citations: missing.length === 0 ? cite(...doneIds) : [],
    },
  ];

  if (missing.length > 0) {
    candidates.push({
      text: `Outstanding items with no source document on file: ${missing
        .map((i) => i.label)
        .join("; ")}.`,
      citations: cite(...missing.map((i) => factIdFor(c.id, i.label))),
    });
  }

  await new Promise((r) => setTimeout(r, 400));

  return {
    headline: `${template.name} — draft`,
    body: candidates.map((s) => s.text).join("\n\n"),
    confidence: CONFIDENCE_BY_CATEGORY[c.category],
    generatedAt: new Date().toISOString(),
    sentences: candidates.filter((s) => s.citations.length > 0),
    unsourcedSpans: candidates.filter((s) => s.citations.length === 0),
    submittable: false,
  };
}
