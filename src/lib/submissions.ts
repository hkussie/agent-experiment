import { CASES } from "@/lib/data";
import type { Case } from "@/lib/types";

/**
 * Approval-gated filing runner — SURFACE ONLY. Nothing is ever submitted from
 * this scaffold: status stops at "approved" and no client may trigger automation.
 *
 * Future storage shape (Postgres, behind these same exports):
 *   submissions(id pk, case_id fk cases(id), portal_id, status, field_spec_version,
 *               attempts, receipt_artifact_id, created_at)
 *   submission_approvals(id pk, submission_id fk, field_key, user_id, at,
 *                        unique (submission_id, field_key))
 *   audit_events(id pk, submission_id fk, actor, action, at, payload jsonb)
 *                        -- append-only: no UPDATE/DELETE grants
 * Migration = swap the function bodies below for a Prisma/pg adapter; exports and
 * call sites stay identical, mirroring the lib/data.ts persistence boundary.
 *
 * Blockers flagged, not generated: real auth (identity for approvals) + envelope-
 * encrypted portal credential vault, a long-lived browser worker outside Next.js
 * for "running" -> "confirmed", object storage for receiptArtifactId, and legal /
 * egress sign-off on the target portal. Portal credentials never enter this module.
 */

export type SubmissionStatus = "draft" | "approved" | "running" | "confirmed" | "failed";

export type Approval = { fieldKey: string; userId: string; at: string };

export type Submission = {
  id: string;
  caseId: string;
  portalId: string;
  status: SubmissionStatus;
  fieldSpecVersion: string;
  approvals: Approval[];
  attempts: number;
  receiptArtifactId?: string;
  createdAt: string;
};

export type AuditEvent = {
  id: string;
  submissionId: string;
  actor: string;
  action: string;
  at: string;
  payload: Record<string, string>;
};

export type FieldSpec = { fieldKey: string; label: string; value: string };

export const FIELD_SPEC_VERSION = "fieldspec-2026-12-01";
/** Queue-required beyond this point; never reachable in the scaffold. */
export const MAX_REACHABLE_STATUS: SubmissionStatus = "approved";

/** Fake session helper — real auth is required before an approval means anything. */
export const FAKE_SESSION = { userId: "user-demo-analyst", name: "Demo Analyst" } as const;
export function currentActor(): string {
  return FAKE_SESSION.userId;
}

export function deriveFieldSpec(c: Case): FieldSpec[] {
  return [
    { fieldKey: "applicant", label: "Applicant name", value: c.applicant },
    { fieldKey: "case_title", label: "Case title", value: c.title },
    { fieldKey: "case_reference", label: "Case reference", value: c.id },
    { fieldKey: "category", label: "Program / category", value: c.category },
    {
      fieldKey: "evidence_summary",
      label: "Evidence summary",
      value: c.checklist.map((i) => `${i.done ? "[x]" : "[ ]"} ${i.label}`).join("; "),
    },
  ];
}

const SUBMISSIONS = new Map<string, Submission>();
const AUDIT: AuditEvent[] = [];
let submissionSeq = 0;
let auditSeq = 0;
const now = () => new Date().toISOString();

function record(submissionId: string, action: string, payload: Record<string, string>): void {
  auditSeq += 1;
  AUDIT.push({
    id: `aud-${String(auditSeq).padStart(4, "0")}`,
    submissionId,
    actor: currentActor(),
    action,
    at: now(),
    payload,
  });
}

export type ApprovalInput = { fieldKey: string; userId: string; at?: string };
export type CreateSubmissionInput = {
  caseId: string;
  portalId?: string;
  approvals?: ApprovalInput[];
};
export type CreateSubmissionResult =
  | { ok: true; submission: Submission }
  | { ok: false; error: "unknown_case"; missingFields: string[] };

export function createSubmission(input: CreateSubmissionInput): CreateSubmissionResult {
  const found = CASES.find((c) => c.id === input.caseId);
  if (!found) return { ok: false, error: "unknown_case", missingFields: [] };

  const spec = deriveFieldSpec(found);
  const keys = new Set(spec.map((f) => f.fieldKey));
  const approvals: Approval[] = [];
  for (const a of input.approvals ?? []) {
    if (!keys.has(a.fieldKey)) continue;
    if (!a.userId) continue;
    if (approvals.some((x) => x.fieldKey === a.fieldKey)) continue; // unique (submission_id, field_key)
    approvals.push({ fieldKey: a.fieldKey, userId: a.userId, at: a.at || now() });
  }

  const missingFields = spec
    .filter((f) => !approvals.some((a) => a.fieldKey === f.fieldKey))
    .map((f) => f.fieldKey);

  submissionSeq += 1;
  const submission: Submission = {
    id: `sub-${String(submissionSeq).padStart(4, "0")}`,
    caseId: found.id,
    portalId: input.portalId ?? `${found.category}-portal`,
    status: missingFields.length === 0 ? "approved" : "draft",
    fieldSpecVersion: FIELD_SPEC_VERSION,
    approvals,
    attempts: 0,
    createdAt: now(),
  };
  SUBMISSIONS.set(submission.id, submission);
  record(submission.id, "submission.created", { status: submission.status, caseId: found.id });

  return { ok: true, submission };
}

export function getSubmission(id: string): Submission | undefined {
  return SUBMISSIONS.get(id);
}

export function listSubmissions(caseId: string): Submission[] {
  return [...SUBMISSIONS.values()].filter((s) => s.caseId === caseId);
}

export function getFieldSpec(caseId: string): FieldSpec[] | null {
  const found = CASES.find((c) => c.id === caseId);
  return found ? deriveFieldSpec(found) : null;
}

/** Append-only status timeline for polling; oldest first. */
export function getTimeline(submissionId: string): AuditEvent[] {
  return AUDIT.filter((e) => e.submissionId === submissionId);
}
