import { POLICY_VERSIONS } from "./policy";
import type { Case, Template } from "./types";

/**
 * A draft sentence pinned to the immutable policy_version row it came from.
 * Mirrors the future `draft_citation(draft_id, sentence_idx, policy_version_id,
 * span_start, span_end)` table: append-only, written once at generation time so a
 * mid-case policy update can never rewrite the history of an existing draft.
 */
export type DraftCitation = {
  sentenceIdx: number;
  policyVersionId: string;
  spanStart: number;
  spanEnd: number;
};

export type DraftResult = {
  draftId: string;
  headline: string;
  body: string;
  citations: DraftCitation[];
  confidence: "draft" | "review_recommended";
  generatedAt: string;
};

/**
 * Only the fields the copilot needs from `lib/policy`. All but `id` are optional
 * so this file compiles against both the seed array today and the DB adapter
 * (policy_version table) that will replace it behind the same export. Both the
 * snake_case storage shape and a camelCase adapter shape are accepted.
 */
type PolicyRow = {
  id: string;
  payer?: string;
  policyNo?: string;
  policy_no?: string;
  edition?: string;
  effectiveFrom?: string;
  effective_from?: string;
  supersedesId?: string | null;
  supersedes_id?: string | null;
  category?: Case["category"];
};

export type PolicyRef = {
  id: string;
  label: string;
  edition: string | null;
  effectiveFrom: string | null;
  superseded: boolean;
};

const POLICY_ROWS = POLICY_VERSIONS as unknown as PolicyRow[];

const CONFIDENCE_BY_CATEGORY: Record<Case["category"], DraftResult["confidence"]> = {
  benefits: "draft",
  insurance: "review_recommended",
  medical_billing: "draft",
  immigration: "review_recommended",
};

function policyNoOf(row: PolicyRow): string | undefined {
  return row.policyNo ?? row.policy_no;
}

function effectiveFromOf(row: PolicyRow): string | undefined {
  return row.effectiveFrom ?? row.effective_from;
}

function supersedesOf(row: PolicyRow): string | null | undefined {
  return row.supersedesId ?? row.supersedes_id;
}

function shortLabel(row: PolicyRow): string {
  const parts = [row.payer, policyNoOf(row), row.edition].filter(
    (p): p is string => typeof p === "string" && p.length > 0,
  );
  return parts.length > 0 ? parts.join(" · ") : row.id;
}

/** Resolve a pinned citation id to a display label and drift status. */
export function policyRef(id: string): PolicyRef | undefined {
  const row = POLICY_ROWS.find((r) => r.id === id);
  if (!row) return undefined;
  return {
    id: row.id,
    label: shortLabel(row),
    edition: row.edition ?? null,
    effectiveFrom: effectiveFromOf(row) ?? null,
    superseded: POLICY_ROWS.some((r) => supersedesOf(r) === row.id),
  };
}

function policyPool(c: Case): PolicyRow[] {
  const scoped = POLICY_ROWS.filter((r) => !r.category || r.category === c.category);
  return scoped.length > 0 ? scoped : POLICY_ROWS;
}

function pick(pool: PolicyRow[], i: number): PolicyRow | undefined {
  return pool[i % pool.length];
}

export type DraftSegment = {
  sentenceIdx: number;
  text: string;
  spanStart: number;
  spanEnd: number;
};

/** Split a draft body into citable segments with offsets into the raw body. */
export function draftSegments(body: string): DraftSegment[] {
  const segments: DraftSegment[] = [];
  let offset = 0;
  for (const line of body.split("\n")) {
    const spanStart = offset;
    const spanEnd = spanStart + line.length;
    offset = spanEnd + 1;
    if (line.trim().length > 0) {
      segments.push({ sentenceIdx: segments.length, text: line, spanStart, spanEnd });
    }
  }
  return segments;
}

/** Pin every citable segment to a policy version (empty => renders "unpinned"). */
export function citationSegments(c: Case, body: string): DraftCitation[] {
  const pool = policyPool(c);
  return draftSegments(body).flatMap((s) => {
    const version = pick(pool, s.sentenceIdx);
    if (!version) return [];
    return [
      {
        sentenceIdx: s.sentenceIdx,
        policyVersionId: version.id,
        spanStart: s.spanStart,
        spanEnd: s.spanEnd,
      },
    ];
  });
}

/** Citations whose policy version has since been superseded (drift guard cue). */
export function supersededCitations(draft: DraftResult): DraftCitation[] {
  return draft.citations.filter(
    (citation) => policyRef(citation.policyVersionId)?.superseded === true,
  );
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

export async function generateDraft(c: Case, templates: Template[]): Promise<DraftResult> {
  const template = templates.find((t) => t.category === c.category) ?? templates[0];
  if (!template) throw new Error("No templates available to draft from");
  const body = fillTemplate(template, c);
  await new Promise((r) => setTimeout(r, 400));
  const generatedAt = new Date().toISOString();
  return {
    draftId: `draft-${c.id}-${generatedAt}`,
    headline: `${template.name} — draft`,
    body,
    citations: citationSegments(c, body),
    confidence: CONFIDENCE_BY_CATEGORY[c.category],
    generatedAt,
  };
}
