import type { Case, Template } from "@/lib/types";

/**
 * Defense Memo — documentation-grounded coding proposals.
 *
 * Persistence boundary: every artifact flows through the accessors below
 * (`recordDraftArtifact`, `listDraftArtifacts`, `acceptDraftArtifact`).
 * Future storage shape (Postgres, swap-in is an adapter inside `src/lib/data.ts`
 * keeping these exact accessors — no component-level state):
 *
 *   draft_artifact(
 *     id               text primary key,
 *     case_id          text not null references "case"(id),
 *     model            text not null,
 *     prompt_hash      text not null,
 *     output_json      jsonb not null,
 *     redacted_excerpt text not null,
 *     created_at       timestamptz not null,
 *     accepted_at      timestamptz,
 *     edited_diff      text,
 *     reviewer_id      text
 *   );
 *   create index draft_artifact_case_prompt_idx on draft_artifact (case_id, prompt_hash);
 *
 * No raw PHI is stored: only a hash plus a redacted excerpt. `edited_diff` is the
 * signal that measures the accept-or-edit hypothesis and later becomes eval data.
 * auth required: artifacts + note text are PHI — real auth, BAA and an append-only
 * audit log land before any non-synthetic note. Nothing here ever auto-submits.
 */

export type MemoCitation = {
  line: number;
  source: "summary" | "checklist" | "template";
  text: string;
};

export type DowncodeFlag = { from: string; to: string; reason: string };

export type DefenseMemo = {
  suggestedCode: string;
  codeLabel: string;
  confidence: "draft" | "review_recommended";
  downcode: DowncodeFlag | null;
  citations: MemoCitation[];
  memo: string;
  model: string;
};

export type DraftArtifact = {
  id: string;
  caseId: string;
  model: string;
  promptHash: string;
  outputJson: DefenseMemo;
  redactedExcerpt: string;
  createdAt: string;
  acceptedAt: string | null;
  editedDiff: string | null;
  reviewerId: string | null;
};

const CODE_BY_CATEGORY: Record<Case["category"], { code: string; label: string }> = {
  benefits: { code: "99213", label: "Established patient, low complexity" },
  insurance: { code: "99214", label: "Established patient, moderate complexity" },
  medical_billing: { code: "99212", label: "Straightforward medical decision making" },
  immigration: { code: "99215", label: "Established patient, high complexity" },
};

const DOWNCODE_STEP: Record<string, string> = {
  "99215": "99214",
  "99214": "99213",
  "99213": "99212",
  "99212": "99211",
};

/** Strips identifiers and digits so only a hash + excerpt of the prompt is retained. */
export function redact(text: string): string {
  return text
    .replace(/\b\d[\w-]*\b/g, "[num]")
    .replace(/\b[A-Z][a-z]+,\s?[A-Z]\./g, "[name]");
}

export function promptHash(prompt: string): string {
  const source = redact(prompt);
  let h = 5381;
  for (let i = 0; i < source.length; i += 1) {
    h = ((h << 5) + h + source.charCodeAt(i)) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export function buildDefenseMemo(
  c: Case,
  template: Template,
  model = "stub-deterministic-v1",
): DefenseMemo {
  const base = CODE_BY_CATEGORY[c.category];
  const done = c.checklist.filter((i) => i.done);
  const outstanding = c.checklist.filter((i) => !i.done);

  const citations: MemoCitation[] = [
    { line: 1, source: "summary", text: c.summary },
    ...done.map((i, idx) => ({
      line: idx + 2,
      source: "checklist" as const,
      text: `${i.label} — documented`,
    })),
    ...outstanding.map((i, idx) => ({
      line: done.length + idx + 2,
      source: "checklist" as const,
      text: `${i.label} — not supported by the note`,
    })),
  ];

  const downcode: DowncodeFlag | null =
    outstanding.length > 0
      ? {
          from: base.code,
          to: DOWNCODE_STEP[base.code] ?? base.code,
          reason: `Note does not document: ${outstanding.map((i) => i.label).join("; ")}.`,
        }
      : null;

  const code = downcode ? downcode.to : base.code;
  const lines = [
    `${template.name.toUpperCase()} — DEFENSE MEMO (proposal)`,
    ``,
    `Proposed code: ${code} (${base.label})`,
    `Template: ${template.id}`,
    ``,
    `LINE-CITED SUPPORT`,
    ...citations.map((cit) => `[${cit.line}] (${cit.source}) ${cit.text}`),
    ``,
    `ASSESSMENT`,
    downcode
      ? `DOWNCODE RECOMMENDED: ${downcode.from} -> ${downcode.to}. ${downcode.reason}`
      : `Documentation supports the proposed level; no unsupported element found.`,
    ``,
    `STATUS: draft only — a human biller reviews, edits and accepts. Nothing is submitted.`,
  ];

  return {
    suggestedCode: code,
    codeLabel: base.label,
    confidence: outstanding.length > 0 ? "review_recommended" : "draft",
    downcode,
    citations,
    memo: lines.join("\n"),
    model,
  };
}

/** Async-shaped wrapper so the route handler can swap in the Ollama call unchanged. */
export async function generateDefenseMemo(
  c: Case,
  template: Template,
  model = "stub-deterministic-v1",
): Promise<DefenseMemo> {
  await new Promise((resolve) => setTimeout(resolve, 120));
  return buildDefenseMemo(c, template, model);
}

const ARTIFACTS: DraftArtifact[] = [];

export function recordDraftArtifact(input: {
  caseId: string;
  model: string;
  prompt: string;
  outputJson: DefenseMemo;
  reviewerId: string | null;
}): DraftArtifact {
  const hash = promptHash(input.prompt);
  const artifact: DraftArtifact = {
    id: `draft-${input.caseId}-${hash}-${ARTIFACTS.length + 1}`,
    caseId: input.caseId,
    model: input.model,
    promptHash: hash,
    outputJson: input.outputJson,
    redactedExcerpt: redact(input.prompt).slice(0, 280),
    createdAt: new Date().toISOString(),
    acceptedAt: null,
    editedDiff: null,
    reviewerId: input.reviewerId,
  };
  ARTIFACTS.push(artifact);
  return artifact;
}

export function listDraftArtifacts(caseId: string): DraftArtifact[] {
  return ARTIFACTS.filter((a) => a.caseId === caseId);
}

export function getDraftArtifact(id: string): DraftArtifact | null {
  return ARTIFACTS.find((a) => a.id === id) ?? null;
}

export function acceptDraftArtifact(
  id: string,
  input: { reviewerId: string; editedDiff?: string | null } = { reviewerId: "demo-reviewer" },
): DraftArtifact | null {
  const artifact = ARTIFACTS.find((a) => a.id === id);
  if (!artifact) return null;
  artifact.acceptedAt = new Date().toISOString();
  artifact.reviewerId = input.reviewerId;
  artifact.editedDiff = input.editedDiff ?? null;
  return artifact;
}
