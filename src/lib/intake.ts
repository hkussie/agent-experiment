import type { Case } from "./types";

/**
 * Confidence-gated voice intake — shared contract + deterministic stubs.
 *
 * Persistence boundary: this module never imports lib/data.ts and never writes to a
 * Case. It only returns *proposals*; a value reaches a case after an explicit
 * per-field confirmation (see `confirmField`). Audio is referenced by `audioRef`
 * only — no blobs or base64 ever land in the seed arrays.
 *
 * Future storage shape (one row per canonical field, immutable audit trail):
 *   intake_sessions(id, case_id fk, transcript_ref, duration_sec, audio_ref, created_at, confirmed_at)
 *   intake_fields(session_id fk, key, value, confidence, span_start, span_end, confirmed_by, confirmed_at)
 * Object storage (S3 / Vercel Blob) holds the audio. pgvector over transcripts is a
 * later phase and needs its own architectural note.
 */

export const EXTRACT_SCHEMA = [
  { key: "applicant", label: "Applicant name" },
  { key: "phone", label: "Contact phone" },
  { key: "county", label: "County / jurisdiction" },
  { key: "category", label: "Program category" },
  { key: "householdSize", label: "Household size" },
  { key: "incomeMonthly", label: "Monthly income" },
  { key: "incomeSource", label: "Income source" },
  { key: "denialReason", label: "Denial / rejection reason" },
  { key: "deadline", label: "Appeal deadline" },
  { key: "documentsOnHand", label: "Documents on hand" },
  { key: "language", label: "Notice language" },
  { key: "summary", label: "Summary of request" },
] as const;

export type IntakeFieldKey = (typeof EXTRACT_SCHEMA)[number]["key"];

export const FIELD_LABELS: Record<IntakeFieldKey, string> = EXTRACT_SCHEMA.reduce(
  (acc, f) => ({ ...acc, [f.key]: f.label }),
  {} as Record<IntakeFieldKey, string>,
);

export type ExtractedField = {
  key: IntakeFieldKey;
  value: string;
  /** 0..1 model confidence for this field, from the extraction pass. */
  confidence: number;
  spanStart: number;
  spanEnd: number;
  confirmedBy: string | null;
  confirmedAt: string | null;
};

export type IntakeSession = {
  id: string;
  caseId: string;
  transcriptText: string;
  durationSec: number;
  audioRef: string;
  extractedFields: ExtractedField[];
  confirmedAt: string | null;
};

/** Fields at or below this confidence render empty — never a guess. */
export const CONFIDENCE_THRESHOLD = 0.7;

/** v1 is a synchronous single-shot; queues/retry-backoff are out of scope. */
export const EXTRACTION_TIMEOUT_MS = 12000;

/** Fake session standing in for the future lib/session.ts. Auth required (PII/PHI). */
export type FakeSession = {
  orgId: string;
  user: { id: string; name: string; role: string };
  retentionDays: number;
};

export const INTAKE_SESSION: FakeSession = {
  orgId: "org-demo",
  user: { id: "user-intake-1", name: "Riley Chen", role: "Intake specialist" },
  retentionDays: 30,
};

export function isLowConfidence(f: ExtractedField): boolean {
  return f.confidence < CONFIDENCE_THRESHOLD;
}

/** Low-confidence fields start blank so the reviewer must type or accept a value. */
export function suggestedValue(f: ExtractedField): string {
  return isLowConfidence(f) ? "" : f.value;
}

export function confirmField(
  fields: ExtractedField[],
  key: IntakeFieldKey,
  value: string,
  reviewer: string,
): ExtractedField[] {
  const trimmed = value.trim();
  if (trimmed.length === 0) return fields; // gate: no value, no write
  const at = new Date().toISOString();
  return fields.map((f) =>
    f.key === key ? { ...f, value: trimmed, confirmedBy: reviewer, confirmedAt: at } : f,
  );
}

export function counts(fields: ExtractedField[]): { confirmed: number; total: number } {
  return { confirmed: fields.filter((f) => f.confirmedAt !== null).length, total: fields.length };
}

function buildTranscript(c: Case): string {
  const categoryLabel = c.category.replace(/_/g, " ");
  return [
    `INTAKE CALL TRANSCRIPT — ${c.id}`,
    "Specialist: Thanks for calling CasePilot intake. Who am I speaking with?",
    `Caller: My name is ${c.applicant}.`,
    "Specialist: What is the best number to reach you?",
    "Caller: (415) 555-0148.",
    "Specialist: Which county are you in?",
    "Caller: Alameda County.",
    "Specialist: What kind of matter is this?",
    `Caller: It's a ${categoryLabel} case.`,
    "Specialist: How many people are in your household?",
    "Caller: 4 people, including two kids.",
    "Specialist: Roughly what do you bring in each month?",
    "Caller: About $2,140 a month.",
    "Specialist: Where does that come from?",
    "Caller: It's part-time retail work at a hardware store.",
    "Specialist: Did the notice say why the case closed?",
    "Caller: The letter said I missed the redetermination window.",
    "Specialist: Is there a deadline on the notice?",
    "Caller: Yes, December 18, 2026.",
    "Specialist: What paperwork do you already have?",
    "Caller: I have pay stubs and a lease in a folder.",
    "Specialist: Anything else before we wrap up?",
    "Caller: I got a letter saying my SNAP case was closed and I need it reopened before the deadline.",
    "Specialist: Which language do you prefer for notices?",
    "Caller: Spanish, please.",
  ].join("\n");
}

function field(
  transcript: string,
  key: IntakeFieldKey,
  value: string,
  confidence: number,
): ExtractedField {
  const at = transcript.indexOf(value);
  const start = at >= 0 ? at : 0;
  return {
    key,
    value,
    confidence,
    spanStart: start,
    spanEnd: at >= 0 ? start + value.length : 0,
    confirmedBy: null,
    confirmedAt: null,
  };
}

/**
 * Deterministic, async-shaped stand-in for
 * POST /api/intake/transcribe + POST /api/intake/extract (server-only, keys from env).
 */
export async function buildIntakeSession(c: Case): Promise<IntakeSession> {
  const transcriptText = buildTranscript(c);
  await new Promise((r) => setTimeout(r, 350));
  const categoryLabel = c.category.replace(/_/g, " ");
  const extractedFields: ExtractedField[] = [
    field(transcriptText, "applicant", c.applicant, 0.97),
    field(transcriptText, "phone", "(415) 555-0148", 0.93),
    field(transcriptText, "county", "Alameda County", 0.88),
    field(transcriptText, "category", categoryLabel, 0.91),
    field(transcriptText, "householdSize", "4 people", 0.84),
    field(transcriptText, "incomeMonthly", "$2,140", 0.76),
    field(transcriptText, "incomeSource", "part-time retail work", 0.64),
    field(transcriptText, "denialReason", "missed the redetermination window", 0.72),
    field(transcriptText, "deadline", "December 18, 2026", 0.58),
    field(transcriptText, "documentsOnHand", "pay stubs and a lease", 0.81),
    field(transcriptText, "language", "Spanish", 0.49),
    field(
      transcriptText,
      "summary",
      "I got a letter saying my SNAP case was closed and I need it reopened before the deadline.",
      0.87,
    ),
  ];
  return {
    id: `intake-${c.id}`,
    caseId: c.id,
    transcriptText,
    durationSec: 286,
    audioRef: `s3://casepilot-intake/${c.id}/call.m4a`,
    extractedFields,
    confirmedAt: null,
  };
}
