import type { Case, Template } from "./types";
import * as dataModule from "./data";

/**
 * Citation-ledger drafts: every sentence must resolve to a source citation, and
 * sentences that resolve to nothing are counted so the UI can gate "ready".
 *
 * Persistence boundary: the source corpus is seeded in src/lib/data.ts (SOURCES).
 * Future storage shape (documented, not implemented here):
 *   sources(id, doc_type, issuer, effective_date, body)
 *   source_chunks(id, source_id, span_start, span_end, embedding vector(768))
 *   draft_citations(draft_id, block_idx, source_id, span_start, span_end, reviewer_id)
 * Real grounding needs chunking + embeddings behind an ingest route handler at
 * src/app/api/sources/ingest/**; this module stays a deterministic stub.
 */

export type SourceDoc = {
  id: string;
  docType: string;
  issuer?: string;
  effectiveDate?: string;
  text?: string;
};

export type Citation = { sourceId: string; quoteSpan: string };
export type DraftBlock = { text: string; citations: Citation[] };

export type DraftResult = {
  headline: string;
  body: string;
  blocks: DraftBlock[];
  unsupportedCount: number;
  status: "ready" | "needs_support";
  confidence: "draft" | "review_recommended";
  generatedAt: string;
};

const CONFIDENCE_BY_CATEGORY: Record<Case["category"], DraftResult["confidence"]> = {
  benefits: "draft",
  insurance: "review_recommended",
  medical_billing: "draft",
  immigration: "review_recommended",
};

const STOP_WORDS = new Set([
  "this", "that", "with", "from", "have", "been", "will", "shall", "must", "your",
  "their", "above", "under", "into", "when", "then", "than", "they", "them", "were",
  "which", "while", "case", "draft", "note", "here", "also",
]);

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

function seedSources(): SourceDoc[] {
  const seeded = (dataModule as unknown as { SOURCES?: SourceDoc[] }).SOURCES;
  return seeded ?? [];
}

function sourceTextOf(source: SourceDoc): string {
  const record = source as unknown as { text?: string; body?: string };
  return record.text ?? record.body ?? "";
}

function terms(text: string): string[] {
  const seen = new Set<string>();
  for (const raw of text.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/)) {
    if (raw.length >= 4 && !STOP_WORDS.has(raw)) seen.add(raw);
  }
  return [...seen];
}

function quoteFor(source: string, matched: string[]): string {
  const lower = source.toLowerCase();
  for (const term of matched) {
    const at = lower.indexOf(term);
    if (at === -1) continue;
    const start = source.lastIndexOf(".", at) + 1;
    const stop = source.indexOf(".", at);
    const span = source.slice(Math.max(0, start), stop === -1 ? source.length : stop + 1).trim();
    if (span.length > 0) return span.slice(0, 180);
  }
  return source.trim().slice(0, 180);
}

function citationsFor(sentence: string, corpus: SourceDoc[]): Citation[] {
  const wanted = terms(sentence);
  if (wanted.length === 0) return [];
  const scored: { score: number; source: SourceDoc; matched: string[] }[] = [];
  for (const source of corpus) {
    const body = sourceTextOf(source);
    if (!body) continue;
    const haystack = body.toLowerCase();
    const matched = wanted.filter((term) => haystack.includes(term));
    if (matched.length === 0) continue;
    scored.push({ score: matched.length, source, matched });
  }
  scored.sort((a, b) => b.score - a.score || a.source.id.localeCompare(b.source.id));
  return scored.slice(0, 2).map((entry) => ({
    sourceId: entry.source.id,
    quoteSpan: quoteFor(sourceTextOf(entry.source), entry.matched),
  }));
}

function splitSentences(body: string): string[] {
  return body
    .split(/\n+/)
    .flatMap((line) => line.match(/[^.!?]+[.!?]*/g) ?? [])
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length > 0 && /[a-z0-9]/i.test(sentence));
}

export async function generateDraft(
  c: Case,
  templates: Template[],
  sources?: SourceDoc[],
): Promise<DraftResult> {
  const template = templates.find((t) => t.category === c.category) ?? templates[0];
  if (!template) throw new Error("No templates available to draft from");
  const body = fillTemplate(template, c);
  const corpus = sources ?? seedSources();
  const blocks: DraftBlock[] = splitSentences(body).map((text) => ({
    text,
    citations: citationsFor(text, corpus),
  }));
  const unsupportedCount = blocks.filter((block) => block.citations.length === 0).length;
  await new Promise((resolve) => setTimeout(resolve, 400));
  return {
    headline: `${template.name} — draft`,
    body,
    blocks,
    unsupportedCount,
    status: unsupportedCount === 0 ? "ready" : "needs_support",
    confidence: CONFIDENCE_BY_CATEGORY[c.category],
    generatedAt: new Date().toISOString(),
  };
}
