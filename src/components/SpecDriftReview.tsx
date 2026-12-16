"use client";

import { useMemo, useState } from "react";

/**
 * Presentation types only. The concrete data lives behind src/lib/spec-registry.ts
 * (SpecAssertion / SpecChange / CaseComplianceCheck); the page passes the read-only
 * projection returned by runCaseRecheck() so this component never declares state.
 */
export type RecheckRow = {
  assertionId: string;
  formId: string;
  field: string;
  authority: string;
  specValue: string;
  caseValue: string;
  status: "ok" | "drift" | "unknown";
  sourceQuote?: string;
};

export type DriftChange = {
  id: string;
  assertionId: string;
  formId: string;
  field: string;
  oldValue: string;
  newValue: string;
  detectedAt: string;
  severity: "low" | "medium" | "high";
};

type Props = {
  caseId: string;
  caseTitle: string;
  rows: RecheckRow[];
  changes: DriftChange[];
  checkedAt?: string;
};

type Status = RecheckRow["status"];
type Filter = "all" | Status;

const FILTERS: Filter[] = ["all", "drift", "unknown", "ok"];
const STATUS_LABEL: Record<Status, string> = { ok: "OK", drift: "Drift", unknown: "Unknown" };
const STATUS_CLASS: Record<Status, string> = {
  ok: "bg-emerald-100 text-emerald-800",
  drift: "bg-red-100 text-red-800",
  unknown: "bg-slate-200 text-slate-600",
};
const SEVERITY_CLASS: Record<DriftChange["severity"], string> = {
  high: "bg-red-100 text-red-800",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-slate-200 text-slate-700",
};

export default function SpecDriftReview({ caseId, caseTitle, rows, changes, checkedAt }: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(changes[0]?.id ?? null);

  const counts = useMemo(() => {
    const base: Record<Status, number> = { ok: 0, drift: 0, unknown: 0 };
    for (const row of rows) base[row.status] += 1;
    return base;
  }, [rows]);

  const visible = useMemo(
    () => (filter === "all" ? rows : rows.filter((row) => row.status === filter)),
    [rows, filter],
  );
  const selected = changes.find((change) => change.id === selectedId) ?? null;

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm" data-testid="spec-drift-review">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Spec drift recheck</h2>
          <p className="text-xs text-slate-500" data-testid="spec-recheck-case">
            {caseTitle} · {caseId}
            {checkedAt ? ` · checked ${checkedAt}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs" data-testid="spec-drift-summary">
          {(["drift", "unknown", "ok"] as Status[]).map((status) => (
            <span
              key={status}
              className={`rounded-full px-2 py-0.5 font-medium ${STATUS_CLASS[status]}`}
              data-testid={`spec-count-${status}`}
            >
              {counts[status]} {status}
            </span>
          ))}
        </div>
      </header>

      <div className="mt-3 flex flex-wrap gap-1" data-testid="spec-filter-bar">
        {FILTERS.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            data-testid={`spec-filter-${value}`}
            className={`rounded border px-2 py-0.5 text-xs ${
              filter === value
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-300 bg-white text-slate-700"
            }`}
          >
            {value === "all" ? "All requirements" : STATUS_LABEL[value]}
          </button>
        ))}
      </div>

      <ul className="mt-3 divide-y divide-slate-100" data-testid="spec-check-list">
        {visible.length === 0 ? (
          <li className="py-2 text-xs text-slate-500" data-testid="spec-check-empty">
            No requirements match this filter.
          </li>
        ) : null}
        {visible.map((row) => (
          <li key={row.assertionId} className="py-2" data-testid={`spec-check-row-${row.assertionId}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-slate-800">
                {row.formId} — {row.field}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase ${STATUS_CLASS[row.status]}`}
                data-testid={`spec-check-status-${row.assertionId}`}
              >
                {STATUS_LABEL[row.status]}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {row.authority} · requirement: {row.specValue} · case: {row.caseValue}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-4 rounded border border-slate-200 bg-slate-50 p-3" data-testid="spec-diff-viewer">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">Detected spec changes</h3>
        {changes.length === 0 ? (
          <p className="mt-1 text-xs text-slate-500" data-testid="spec-change-empty">
            No detected changes for this case.
          </p>
        ) : (
          <ul className="mt-1 flex flex-wrap gap-1" data-testid="spec-change-list">
            {changes.map((change) => (
              <li key={change.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(change.id)}
                  aria-pressed={selectedId === change.id}
                  data-testid={`spec-change-select-${change.id}`}
                  className={`rounded border px-2 py-0.5 text-left text-xs ${
                    selectedId === change.id
                      ? "border-slate-900 bg-white text-slate-900"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <span className={`mr-1 rounded px-1 text-[10px] font-semibold uppercase ${SEVERITY_CLASS[change.severity]}`}>
                    {change.severity}
                  </span>
                  {change.formId} · {change.field}
                </button>
              </li>
            ))}
          </ul>
        )}
        {selected ? (
          <dl className="mt-2 grid grid-cols-1 gap-1 text-xs sm:grid-cols-2" data-testid="spec-diff-detail">
            <div>
              <dt className="text-slate-500">Was</dt>
              <dd className="font-mono text-red-700" data-testid="spec-diff-old">
                {selected.oldValue}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Now</dt>
              <dd className="font-mono text-emerald-700" data-testid="spec-diff-new">
                {selected.newValue}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-500">Detected</dt>
              <dd data-testid="spec-diff-detected">{selected.detectedAt}</dd>
            </div>
          </dl>
        ) : null}
      </div>

      <p className="mt-3 text-[11px] text-slate-500" data-testid="spec-recheck-note">
        Recheck results are proposals for a human reviewer — nothing is filed or sent automatically.
      </p>
    </section>
  );
}
