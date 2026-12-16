import { CASES } from "./data";

/**
 * Intake confirmation adapter. Future storage (Postgres, re-exported via lib/data.ts):
 *   intake_sessions (id pk, case_id -> cases.id, audio_ref, duration_sec,
 *                    consent_captured_at, status)
 *   extracted_fields (id pk, session_id -> intake_sessions.id, field_key, value,
 *                    confidence, source_span jsonb, status, confirmed_by, confirmed_at)
 * The ASR/extraction worker may only INSERT status='unconfirmed' rows; it never writes a
 * case. Confirmation yields a *proposed* patch for a future POST
 * /api/cases/[id]/intake/confirm handler to apply transactionally. Auth required:
 * confirmed_by is the fake reviewer below until per-tenant identity + access log land.
 */

export type IntakeSessionStatus = "transcribed" | "confirming" | "confirmed";
export type ExtractedFieldStatus = "unconfirmed" | "confirmed" | "corrected";
export type SourceSpan = { startMs: number; endMs: number; speaker: "applicant" | "coordinator" };

export type IntakeSession = {
  id: string; caseId: string; audioRef: string; durationSec: number;
  consentCapturedAt: string | null; status: IntakeSessionStatus;
};

export type ExtractedField = {
  id: string; sessionId: string; fieldKey: string; label: string; value: string;
  confidence: number; sourceSpan: SourceSpan; status: ExtractedFieldStatus;
  confirmedBy: string | null; confirmedAt: string | null;
};

export type IntakeSummary = {
  sessionId: string; total: number; confirmed: number; corrected: number;
  unconfirmed: number; consentCaptured: boolean; blockingKeys: string[];
  submissionBlocked: boolean;
};

export const FIELD_LABELS: Record<string, string> = {
  applicant_name: "Applicant name",
  date_of_birth: "Date of birth",
  country_of_birth: "Country of birth",
  household_size: "Household size",
  monthly_income: "Monthly income",
  prior_filings: "Prior filings",
  immigration_status: "Immigration status",
};

/** Eligibility-critical keys: case submission stays blocked until a human confirms them. */
export const ELIGIBILITY_CRITICAL_KEYS: string[] = [
  "date_of_birth", "country_of_birth", "monthly_income", "prior_filings", "immigration_status",
];

let seq = 0;
const field = (
  sessionId: string, fieldKey: string, value: string, confidence: number,
  startMs: number, endMs: number, status: ExtractedFieldStatus = "unconfirmed",
): ExtractedField => ({
  id: `xf-${++seq}`, sessionId, fieldKey, label: FIELD_LABELS[fieldKey] ?? fieldKey,
  value, confidence, sourceSpan: { startMs, endMs, speaker: "applicant" }, status,
  confirmedBy: status === "unconfirmed" ? null : "rev-lynn",
  confirmedAt: status === "unconfirmed" ? null : "2026-12-02T15:04:00.000Z",
});

export const INTAKE_SESSIONS: IntakeSession[] = [
  { id: "intake-1042", caseId: "case-1042", audioRef: "blob://intake/intake-1042.m4a", durationSec: 412, consentCapturedAt: "2026-12-01T14:58:00.000Z", status: "confirming" },
  { id: "intake-1045", caseId: "case-1045", audioRef: "blob://intake/intake-1045.m4a", durationSec: 587, consentCapturedAt: null, status: "transcribed" },
];

export const EXTRACTED_FIELDS: ExtractedField[] = [
  field("intake-1042", "applicant_name", "Maya Johnson", 0.97, 12400, 15800),
  field("intake-1042", "date_of_birth", "1989-04-17", 0.72, 16100, 19800),
  field("intake-1042", "country_of_birth", "Honduras", 0.64, 19900, 22400),
  field("intake-1042", "monthly_income", "1,840 USD", 0.58, 41200, 46900, "corrected"),
  field("intake-1042", "prior_filings", "SNAP 2024, denied", 0.41, 88300, 95200),
  field("intake-1042", "household_size", "4", 0.91, 33000, 35600, "confirmed"),
  field("intake-1045", "applicant_name", "Ama Osei", 0.95, 9100, 11800),
  field("intake-1045", "country_of_birth", "Ghana", 0.88, 12100, 14300),
  field("intake-1045", "immigration_status", "adjustment pending", 0.66, 26700, 32100),
  field("intake-1045", "prior_filings", "I-130 approved 2025", 0.53, 45500, 50200),
];

export type Reviewer = {
  id: string; name: string; role: "intake_coordinator" | "auditor"; tenantId: string;
};

/** Fake session helper — swap for real auth; every confirm is attributed to this id. */
export async function getCurrentReviewer(): Promise<Reviewer> {
  return { id: "rev-lynn", name: "Lynn Ostrowski", role: "intake_coordinator", tenantId: "tenant-legal-aid-01" };
}

export async function listIntakeSessionsForCase(caseId: string): Promise<IntakeSession[]> {
  if (!CASES.some((c) => c.id === caseId)) return [];
  return INTAKE_SESSIONS.filter((s) => s.caseId === caseId);
}

export async function getIntakeSession(sessionId: string): Promise<IntakeSession | null> {
  return INTAKE_SESSIONS.find((s) => s.id === sessionId) ?? null;
}

export async function listExtractedFields(sessionId: string): Promise<ExtractedField[]> {
  return EXTRACTED_FIELDS.filter((f) => f.sessionId === sessionId);
}

export function applyConfirmation(
  fields: ExtractedField[], fieldId: string, reviewerId: string, newValue?: string,
): ExtractedField[] {
  const trimmed = newValue?.trim();
  return fields.map((f) => {
    if (f.id !== fieldId) return f;
    const value = trimmed && trimmed !== f.value ? trimmed : f.value;
    return {
      ...f, value,
      status: value === f.value ? "confirmed" : "corrected",
      confirmedBy: reviewerId,
      confirmedAt: new Date().toISOString(),
    };
  });
}

export function summarize(session: IntakeSession | null, fields: ExtractedField[]): IntakeSummary {
  const blockingKeys = fields
    .filter((f) => f.status === "unconfirmed" && ELIGIBILITY_CRITICAL_KEYS.includes(f.fieldKey))
    .map((f) => f.fieldKey);
  return {
    sessionId: session?.id ?? "",
    total: fields.length,
    confirmed: fields.filter((f) => f.status === "confirmed").length,
    corrected: fields.filter((f) => f.status === "corrected").length,
    unconfirmed: fields.filter((f) => f.status === "unconfirmed").length,
    consentCaptured: Boolean(session?.consentCapturedAt),
    blockingKeys,
    submissionBlocked: blockingKeys.length > 0,
  };
}
