"use client";

import { useCallback, useEffect, useState } from "react";
import { decideRiskFlag, getRiskFlags, requireSession } from "@/lib/policies";

// Row shape read here mirrors ClaimRiskFlag in src/lib/policies.ts:
// { id, caseId, policyChangeId, severity, rationale, status, decidedBy }
type Flag = ReturnType<typeof getRiskFlags>[number];
type Decision = "accepted" | "dismissed";

const SEVERITY_STYLES: Record<string, string> = {
  high: "border-red-200 bg-red-50 text-red-700",
  medium: "border-amber-200 bg-amber-50 text-amber-700",
  low: "border-slate-200 bg-slate-50 text-slate-600",
};

export default function RiskFlagPanel({ caseId }: { caseId: string }) {
  const [flags, setFlags] = useState<Flag[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const session = requireSession();

  const refresh = useCallback(() => {
    setFlags(getRiskFlags({ caseId }));
  }, [caseId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const decide = useCallback(
    (id: string, status: Decision) => {
      decideRiskFlag(id, status, session);
      refresh();
      setNotice(`Flag ${id} ${status} by ${session.name}`);
    },
    [refresh, session],
  );

  const openCount = flags.filter((f) => f.status === "open").length;

  return (
    <section
      data-testid="risk-flag-panel"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">Policy drift radar</h2>
        <p data-testid="risk-flag-summary" className="text-xs text-slate-500">
          {flags.length} flag(s) · {openCount} open · analyst {session.name}
        </p>
      </header>

      {flags.length === 0 ? (
        <p data-testid="risk-flag-empty" className="mt-3 text-sm text-slate-500">
          No payer policy changes currently match this case&apos;s worklist.
        </p>
      ) : (
        <ul className="mt-3 space-y-3">
          {flags.map((flag) => (
            <li
              key={flag.id}
              data-testid={`risk-flag-${flag.id}`}
              className="rounded-lg border border-slate-200 p-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  data-testid={`flag-severity-${flag.id}`}
                  className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                    SEVERITY_STYLES[flag.severity] ?? SEVERITY_STYLES.low
                  }`}
                >
                  {flag.severity}
                </span>
                <span
                  data-testid={`flag-status-${flag.id}`}
                  className="text-xs uppercase tracking-wide text-slate-500"
                >
                  {flag.status}
                </span>
              </div>
              <p data-testid={`flag-rationale-${flag.id}`} className="mt-2 text-sm text-slate-700">
                {flag.rationale}
              </p>
              <p className="mt-1 text-xs text-slate-500">Related change: {flag.policyChangeId}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid={`flag-accept-${flag.id}`}
                  disabled={flag.status !== "open"}
                  onClick={() => decide(flag.id, "accepted")}
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Accept flag
                </button>
                <button
                  type="button"
                  data-testid={`flag-dismiss-${flag.id}`}
                  disabled={flag.status !== "open"}
                  onClick={() => decide(flag.id, "dismissed")}
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Dismiss flag
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p data-testid="risk-flag-notice" className="mt-3 text-xs text-slate-500">
        {notice ?? "Flags are proposals — accepting one never sends payer correspondence."}
      </p>
    </section>
  );
}
