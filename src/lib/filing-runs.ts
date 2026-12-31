/**
 * Filing Runner run/step records behind the per-step approval gate.
 *
 * DB SHAPE (future; this module is the only seed source, mirroring lib/data.ts):
 *   filing_runs(id, case_id, portal_id, template_id, status, started_at, finished_at)
 *   filing_steps(id, run_id, seq, action, target_selector, payload_json, screenshot_url,
 *                status, approved_by, approved_at)
 *   audit_events(id, actor_id, entity, entity_id, action, at)
 * Migration: replace SEED_RUNS/SEED_STEPS with an adapter and make approveFilingStep
 * one transaction (filing_steps.approved_by/approved_at + append-only audit_events).
 * Planned API: GET /api/filing-runs, POST /api/filing-runs/[id]/steps/[seq]/approve.
 * NOT in this scaffold (flagged): job queue + headless-browser workers in a separate
 * process, screenshot object store (`screenshotUrl` is a stub), portal-credential
 * vault, real auth (`approved_by` comes from getFakeSession below).
 * INVARIANT: approving writes an approval row only — no step ever executes here.
 */
import { CASES } from "./data";

export type FilingRunStatus = "awaiting_approval" | "blocked" | "done";
export type FilingStepStatus = "pending_approval" | "approved";

export type FilingRun = {
  id: string;
  caseId: string;
  portalId: string;
  templateId: string;
  status: FilingRunStatus;
  startedAt: string;
  finishedAt: string | null;
};

export type FilingStep = {
  id: string;
  runId: string;
  seq: number;
  action: string;
  targetSelector: string;
  payload: Record<string, string>;
  screenshotUrl: string;
  status: FilingStepStatus;
  approvedBy: string | null;
  approvedAt: string | null;
};

export type AuditEvent = {
  id: string;
  actorId: string;
  entity: "filing_step";
  entityId: string;
  action: "approved";
  at: string;
};

export type FakeSession = { actorId: string; name: string; role: string };

/** Fake session until real auth + per-case authorization land. */
export function getFakeSession(): FakeSession {
  return { actorId: "user-navigator-01", name: "Nia Okafor (Navigator)", role: "Navigator" };
}

const SEED_RUNS: FilingRun[] = [
  { id: "run-2001", caseId: "case-1042", portalId: "county-snap-portal", templateId: "tpl-benefits-redetermination", status: "awaiting_approval", startedAt: "2026-12-02T09:10:00Z", finishedAt: null },
  { id: "run-2002", caseId: "case-1045", portalId: "uscis-elis-portal", templateId: "tpl-immigration-evidence", status: "awaiting_approval", startedAt: "2026-12-02T10:45:00Z", finishedAt: null },
  { id: "run-2003", caseId: "case-1043", portalId: "insurer-appeal-portal", templateId: "tpl-insurance-appeal", status: "blocked", startedAt: "2026-12-01T16:05:00Z", finishedAt: null },
];

const SEED_STEPS: FilingStep[] = [
  { id: "step-2001-1", runId: "run-2001", seq: 1, action: "upload", targetSelector: "#income-proof", payload: { file: "pay-stubs-nov.pdf" }, screenshotUrl: "stub://screens/run-2001/1.png", status: "pending_approval", approvedBy: null, approvedAt: null },
  { id: "step-2001-2", runId: "run-2001", seq: 2, action: "fill", targetSelector: "#residency-attestation", payload: { value: "attested" }, screenshotUrl: "stub://screens/run-2001/2.png", status: "pending_approval", approvedBy: null, approvedAt: null },
  { id: "step-2001-3", runId: "run-2001", seq: 3, action: "review", targetSelector: "#summary-panel", payload: { note: "confirm income totals" }, screenshotUrl: "stub://screens/run-2001/3.png", status: "pending_approval", approvedBy: null, approvedAt: null },
  { id: "step-2002-1", runId: "run-2002", seq: 1, action: "fill", targetSelector: "#alien-number", payload: { value: "A-000-000-000" }, screenshotUrl: "stub://screens/run-2002/1.png", status: "pending_approval", approvedBy: null, approvedAt: null },
  { id: "step-2002-2", runId: "run-2002", seq: 2, action: "upload", targetSelector: "#civil-documents", payload: { file: "marriage-cert-translation.pdf" }, screenshotUrl: "stub://screens/run-2002/2.png", status: "pending_approval", approvedBy: null, approvedAt: null },
  { id: "step-2003-1", runId: "run-2003", seq: 1, action: "fill", targetSelector: "#appeal-reason", payload: { value: "policy exclusion 7.2 disputed" }, screenshotUrl: "stub://screens/run-2003/1.png", status: "pending_approval", approvedBy: null, approvedAt: null },
];

/** Process-local mock of filing_steps.approved_by + the audit_events trail. */
type ApprovalRow = { approvedBy: string; approvedAt: string };
const APPROVALS = new Map<string, ApprovalRow>();
const AUDIT_EVENTS: AuditEvent[] = [];

const KNOWN_CASE_IDS = new Set(CASES.map((c) => c.id));
for (const run of SEED_RUNS) {
  if (!KNOWN_CASE_IDS.has(run.caseId)) {
    throw new Error(`filing-runs: run ${run.id} references unknown case ${run.caseId}`);
  }
}

function withApproval(step: FilingStep): FilingStep {
  const row = APPROVALS.get(step.id);
  if (!row) return { ...step };
  return { ...step, status: "approved", approvedBy: row.approvedBy, approvedAt: row.approvedAt };
}

export function listFilingRuns(): FilingRun[] {
  return SEED_RUNS.map((run) => ({ ...run }));
}

export function getFilingRun(runId: string): FilingRun | null {
  return SEED_RUNS.find((run) => run.id === runId) ?? null;
}

export function listFilingSteps(runId: string): FilingStep[] {
  return SEED_STEPS.filter((step) => step.runId === runId)
    .sort((a, b) => a.seq - b.seq)
    .map(withApproval);
}

export function listRunQueue(): { run: FilingRun; steps: FilingStep[] }[] {
  return listFilingRuns().map((run) => ({ run, steps: listFilingSteps(run.id) }));
}

/** Approve one step: writes an approval row + audit event, never executes. */
export function approveFilingStep(
  stepId: string,
  session: FakeSession = getFakeSession(),
): FilingStep | null {
  const step = SEED_STEPS.find((s) => s.id === stepId);
  if (!step) return null;
  if (!APPROVALS.has(stepId)) {
    const at = new Date().toISOString();
    APPROVALS.set(stepId, { approvedBy: session.actorId, approvedAt: at });
    AUDIT_EVENTS.push({ id: `audit-${AUDIT_EVENTS.length + 1}`, actorId: session.actorId, entity: "filing_step", entityId: stepId, action: "approved", at });
  }
  return withApproval(step);
}

export function listAuditEvents(): AuditEvent[] {
  return AUDIT_EVENTS.map((event) => ({ ...event }));
}
