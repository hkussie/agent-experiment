"use client";

import { useState } from "react";
import {
  approveFilingStep,
  type FakeSession,
  type FilingRun,
  type FilingStep,
} from "@/lib/filing-runs";

type RunQueueEntry = { run: FilingRun; steps: FilingStep[] };

/**
 * Approval queue for queued portal filing runs.
 *
 * Human-in-the-loop by construction: approving a step only records an approval
 * row (in-memory today, `filing_steps.approved_by/approved_at` + an append-only
 * `audit_events` write once persistence lands). Nothing here executes a portal
 * action — execution needs the worker/queue/vault stack flagged in
 * architecture_impact and is deliberately absent.
 */
export default function FilingApprovalQueue({
  runs,
  session,
}: {
  runs: RunQueueEntry[];
  session: FakeSession;
}) {
  const [steps, setSteps] = useState<FilingStep[]>(() =>
    runs.flatMap((entry) => entry.steps),
  );

  const approve = (step: FilingStep) => {
    const updated = approveFilingStep(step.id, session);
    if (!updated) return;
    setSteps((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  return (
    <div data-testid="filing-approval-queue" className="space-y-6">
      <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        Signed in as <span data-testid="filing-reviewer">{session.name}</span>. Approval records a
        decision only — CasePilot never submits to a portal from this console.
      </p>

      {runs.map(({ run }) => {
        const runSteps = steps.filter((s) => s.runId === run.id);
        const approved = runSteps.filter((s) => s.status === "approved").length;
        return (
          <section
            key={run.id}
            data-testid={`filing-run-${run.id}`}
            className="rounded-lg border border-slate-200 bg-white p-4"
          >
            <header className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">{run.portalId}</h2>
                <p className="text-xs text-slate-500">
                  Case {run.caseId} ·{" "}
                  <span data-testid={`run-status-${run.id}`}>
                    {String(run.status).replace(/_/g, " ")}
                  </span>
                </p>
              </div>
              <span
                data-testid={`run-progress-${run.id}`}
                className="text-xs font-medium text-slate-600"
              >
                {approved}/{runSteps.length} approved
              </span>
            </header>

            <ol className="mt-3 space-y-3">
              {runSteps.map((step) => (
                <li
                  key={step.id}
                  data-testid={`filing-step-${step.id}`}
                  className="rounded border border-slate-200 p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">
                        {step.seq}. {step.action}
                      </p>
                      <p className="truncate font-mono text-xs text-slate-500">
                        {step.targetSelector}
                      </p>
                      <p
                        data-testid={`step-status-${step.id}`}
                        className="mt-1 text-xs text-slate-600"
                      >
                        {step.status}
                        {step.approvedBy ? ` · ${step.approvedBy}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid={`approve-step-${step.id}`}
                      onClick={() => approve(step)}
                      disabled={step.status !== "pending_approval"}
                      className="shrink-0 rounded bg-slate-900 px-3 py-1.5 text-xs font-medium text-white disabled:bg-slate-300"
                    >
                      {step.status === "pending_approval" ? "Approve step" : "Approved"}
                    </button>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
