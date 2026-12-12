// Provenance layer for copilot drafts. Mock persistence today; the seed arrays
// below are the only writers and swap for a DB adapter behind these same
// exports. Future schema: Evidence(id, case_id, kind, source_ref, span_start,
// span_end, text), Draft(id, case_id, revision, model, prompt_version, status,
// created_at), DraftSentence(id, draft_id, ordinal, text, supported, gate_reason),
// SentenceEvidence(sentence_id, evidence_id), ReviewAction(id, draft_id,
// sentence_id, action, actor_id, reason, at). Reviewer identity comes from
// lib/session.ts — real auth is required before this trail is defensible.
import { CASES } from "@/lib/data";
import type { Case } from "@/lib/types";

export type EvidenceKind = "document" | "rule" | "field";

export type Evidence = {
  id: string;
  caseId: string;
  kind: EvidenceKind;
  sourceRef: string;
  spanStart: number;
  spanEnd: number;
  text: string;
};

export type DraftRecord = {
  id: string;
  caseId: string;
  revision: number;
  model: string;
  promptVersion: string;
  status: "draft" | "approved" | "discarded";
  createdAt: string;
};

export type DraftSentence = {
  id: string;
  draftId: string;
  ordinal: number;
  text: string;
  supported: boolean;
  evidenceIds: string[];
  gateReason: string | null;
};

export type ReviewAction = {
  id: string;
  draftId: string;
  sentenceId: string;
  action: "accept" | "reject" | "edit";
  actorId: string;
  reason: string | null;
  at: string;
};

type EvidenceSeed = { kind: EvidenceKind; sourceRef: string; text: string };
type SentenceSeed = { text: string; evidenceIds: string[] };

const RULE_TEXT: Record<Case["category"], string> = {
  benefits: "7 CFR 273.12 — a six-month redetermination requires income and residency evidence.",
  insurance: "Policy exclusion 7.2 — coverage denied absent documented medical necessity.",
  medical_billing: "Modifier 54 — surgical care only; not valid for evaluation-only encounters.",
  immigration: "8 CFR 245.2 — adjustment of status requires civil documents and translations.",
};

function seedEvidenceForCase(c: Case): Evidence[] {
  const seeds: EvidenceSeed[] = [
    { kind: "field", sourceRef: `${c.id}:applicant`, text: `${c.applicant} — applicant of record.` },
    { kind: "field", sourceRef: `${c.id}:summary`, text: c.summary },
    { kind: "document", sourceRef: `${c.id}:intake-form`, text: `Intake form submitted ${c.createdAt} (${c.category}).` },
    { kind: "rule", sourceRef: `${c.category}:policy`, text: RULE_TEXT[c.category] },
    {
      kind: "document",
      sourceRef: `${c.id}:checklist`,
      text: c.checklist.map((i) => `${i.label}: ${i.done ? "complete" : "outstanding"}`).join("; "),
    },
  ];
  return seeds.map((s, i) => ({
    id: `${c.id}-ev-${i + 1}`,
    caseId: c.id,
    kind: s.kind,
    sourceRef: s.sourceRef,
    spanStart: 0,
    spanEnd: s.text.length,
    text: s.text,
  }));
}

export const EVIDENCE: Evidence[] = CASES.flatMap(seedEvidenceForCase);

export const DRAFTS: DraftRecord[] = [];
export const DRAFT_SENTENCES: DraftSentence[] = [];
export const REVIEW_ACTIONS: ReviewAction[] = [];

let draftSeq = 0;
let actionSeq = 0;

export function getEvidenceForCase(caseId: string): Evidence[] {
  return EVIDENCE.filter((e) => e.caseId === caseId);
}

export function gateSentences(
  caseId: string,
  input: { id: string; draftId: string; ordinal: number; text: string; evidenceIds: string[] }[],
): DraftSentence[] {
  const valid = new Set(getEvidenceForCase(caseId).map((e) => e.id));
  return input.map((s) => {
    const evidenceIds = s.evidenceIds.filter((id) => valid.has(id));
    const supported = evidenceIds.length > 0;
    return {
      id: s.id,
      draftId: s.draftId,
      ordinal: s.ordinal,
      text: s.text,
      supported,
      evidenceIds,
      gateReason: supported
        ? null
        : s.evidenceIds.length > 0
          ? "cited evidence does not exist for this case"
          : "no supporting evidence attached",
    };
  });
}

export function createDraftRecord(input: {
  caseId: string;
  sentences: SentenceSeed[];
  model?: string;
  promptVersion?: string;
}): { draft: DraftRecord; sentences: DraftSentence[] } {
  draftSeq += 1;
  const draft: DraftRecord = {
    id: `${input.caseId}-draft-${draftSeq}`,
    caseId: input.caseId,
    revision: DRAFTS.filter((d) => d.caseId === input.caseId).length + 1,
    model: input.model ?? "deterministic-stub",
    promptVersion: input.promptVersion ?? "provenance-v1",
    status: "draft",
    createdAt: new Date().toISOString(),
  };
  const sentences = gateSentences(
    input.caseId,
    input.sentences.map((s, i) => ({
      id: `${draft.id}-s${i + 1}`,
      draftId: draft.id,
      ordinal: i + 1,
      text: s.text,
      evidenceIds: s.evidenceIds,
    })),
  );
  DRAFTS.push(draft);
  DRAFT_SENTENCES.push(...sentences);
  return { draft, sentences };
}

function seedDraft(caseId: string, sentences: SentenceSeed[]): void {
  createDraftRecord({ caseId, sentences, model: "deterministic-stub", promptVersion: "provenance-v1" });
}

seedDraft("case-1042", [
  { text: "Maya Johnson is the applicant of record for this redetermination.", evidenceIds: ["case-1042-ev-1"] },
  { text: "Income verification is complete for the re-check window.", evidenceIds: ["case-1042-ev-5"] },
  { text: "The landlord residency affidavit was received and accepted.", evidenceIds: [] },
]);

export function getSentencesForDraft(draftId: string): DraftSentence[] {
  return DRAFT_SENTENCES.filter((s) => s.draftId === draftId).sort((a, b) => a.ordinal - b.ordinal);
}

export function getLatestDraft(caseId: string): DraftRecord | undefined {
  return DRAFTS.filter((d) => d.caseId === caseId).at(-1);
}

export function getDraft(draftId: string): DraftRecord | undefined {
  return DRAFTS.find((d) => d.id === draftId);
}

export function isApprovable(draftId: string): boolean {
  const sentences = getSentencesForDraft(draftId);
  return sentences.length > 0 && sentences.every((s) => s.supported);
}

export function recordReviewAction(input: Omit<ReviewAction, "id" | "at">): ReviewAction {
  actionSeq += 1;
  const action: ReviewAction = {
    ...input,
    id: `${input.draftId}-act-${actionSeq}`,
    at: new Date().toISOString(),
  };
  REVIEW_ACTIONS.push(action);
  return action;
}

export function getReviewActions(draftId: string): ReviewAction[] {
  return REVIEW_ACTIONS.filter((a) => a.draftId === draftId);
}

export function attachEvidenceToSentence(input: {
  draftId: string;
  sentenceId: string;
  evidenceId: string;
}): DraftSentence | undefined {
  const index = DRAFT_SENTENCES.findIndex(
    (s) => s.draftId === input.draftId && s.id === input.sentenceId,
  );
  if (index === -1) return undefined;
  const sentence = DRAFT_SENTENCES[index];
  const draft = DRAFTS.find((d) => d.id === input.draftId);
  if (!draft) return undefined;

  const [regated] = gateSentences(draft.caseId, [
    {
      id: sentence.id,
      draftId: sentence.draftId,
      ordinal: sentence.ordinal,
      text: sentence.text,
      evidenceIds: Array.from(new Set([...sentence.evidenceIds, input.evidenceId])),
    },
  ]);
  DRAFT_SENTENCES[index] = regated;
  return regated;
}

export function approveDraft(draftId: string): DraftRecord | undefined {
  const draft = getDraft(draftId);
  if (!draft) return undefined;
  if (!isApprovable(draftId)) return undefined;
  draft.status = "approved";
  return draft;
}

export function discardDraft(draftId: string): DraftRecord | undefined {
  const draft = getDraft(draftId);
  if (!draft) return undefined;
  draft.status = "discarded";
  return draft;
}
