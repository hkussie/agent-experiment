"use client";

// Edition Guard readiness surface. Advisory only — nothing here submits, exports
// or files anything (human-in-the-loop invariant). The Case arrives as a prop from
// the server page; this component never imports src/lib/data.ts.

import { useMemo, useState } from "react";
import type { Case } from "@/lib/types";
import { evaluateFilingReadiness } from "@/lib/filing";

type Severity = "pass" | "warning" | "blocker";

type ReadinessFinding = {
  id: string;
  formId: string;
  severity: Severity;
  message: string;
};

type ReadinessRun = {
  asOfDate: string;
  findings: ReadinessFinding[];
};

const SEVERITY_LABEL: Record<Severity, string> = {
  pass: "Pass",
  warning: "Warning",
  blocker: "Blocker",
};

const SEVERITY_CLASS: Record<Severity, string> = {
  pass: "bg-emerald-100 text-emerald-800",
  warning: "bg-amber-100 text-amber-800",
  blocker: "bg-rose-100 text-rose-800",
};

function toSeverity(value: unknown): Severity {
  return value === "pass" || value === "blocker" ? value : "warning";
}

function normalizeRun(raw: unknown, fallbackDate: string): ReadinessRun {
  const value = (raw ?? {}) as Record<string, unknown>;
  const list = Array.isArray(value.findings) ? value.findings : [];
  return {
    asOfDate: typeof value.asOfDate === "string" ? value.asOfDate : fallbackDate,
    findings: list.map((entry, index) => {
      const finding = (entry ?? {}) as Record<string, unknown>;
      return {
        id: typeof finding.id === "string" ? finding.id : `finding-${index}`,
        formId: typeof finding.formId === "string" ? finding.formId : "unknown-form",
        severity: toSeverity(finding.severity),
        message:
          typeof finding.message === "string" ? finding.message : "No detail recorded.",
      };
    }),
  };
}

export default function FilingReadinessPanel({ caseItem }: { caseItem: Case }) {
  const [asOfDate, setAsOfDate] = useState(caseItem.createdAt);
  const [run, setRun] = useState<ReadinessRun | null>(null);

  const counts = useMemo(() => {
    const findings = run?.findings ?? [];
    return {
      total: findings.length,
      blockers: findings.filter((f) => f.severity === "blocker").length,
      warnings: findings.filter((f) => f.severity === "warning").length,
    };
  }, [run]);

  function handleRun() {
    const raw: unknown = evaluateFilingReadiness(caseItem, asOfDate);
    setRun(normalizeRun(raw, asOfDate));
  }

  return (
    <section
      data-testid="filing-readiness-panel"
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
    >
      <header className="mb-3">
        <h2 className="text-base font-semibold text-slate-900">Edition Guard</h2>
        <p className="text-xs text-slate-500">
          Checks form editions and fees against the filing date. Findings are advisory.
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
          Readiness as of
          <input
            type="date"
            data-testid="readiness-as-of-input"
            value={asOfDate}
            onChange={(event) => setAsOfDate(event.target.value)}
            className="rounded border border-slate-300 px-2 py-1 text-sm text-slate-900"
          />
        </label>
        <button
          type="button"
          data-testid="readiness-run-button"
          onClick={handleRun}
          className="rounded bg-slate-900 px-3 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          Run readiness check
        </button>
      </div>

      {run ? (
        <div data-testid="readiness-results" className="mt-4 space-y-3">
          <p data-testid="readiness-snapshot-date" className="text-xs text-slate-500">
            Spec snapshot evaluated as of {run.asOfDate}
          </p>
          <dl className="flex gap-4 text-xs text-slate-600">
            <div data-testid="readiness-blocker-count">
              Blockers: <span className="font-semibold text-rose-700">{counts.blockers}</span>
            </div>
            <div data-testid="readiness-warning-count">
              Warnings: <span className="font-semibold text-amber-700">{counts.warnings}</span>
            </div>
            <div data-testid="readiness-finding-count">
              Findings: <span className="font-semibold text-slate-900">{counts.total}</span>
            </div>
          </dl>

          {counts.total === 0 ? (
            <p data-testid="readiness-empty" className="text-sm text-emerald-700">
              No edition or fee drift detected for this filing date.
            </p>
          ) : (
            <ul data-testid="readiness-findings" className="space-y-2">
              {run.findings.map((finding) => (
                <li
                  key={finding.id}
                  data-testid={`readiness-finding-${finding.id}`}
                  className="rounded border border-slate-200 p-2 text-sm"
                >
                  <span
                    data-testid={`readiness-severity-${finding.id}`}
                    className={`mr-2 rounded px-2 py-0.5 text-xs font-semibold ${SEVERITY_CLASS[finding.severity]}`}
                  >
                    {SEVERITY_LABEL[finding.severity]}
                  </span>
                  <span className="font-mono text-xs text-slate-500">{finding.formId}</span>
                  <span className="ml-2 text-slate-700">{finding.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}
