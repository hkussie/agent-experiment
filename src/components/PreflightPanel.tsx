"use client";

import { useMemo, useState } from "react";

export type PreflightSeverity = "high" | "medium" | "low";
export type PreflightStatus = "open" | "resolved" | "dismissed";

export type PreflightFieldRef = {
  formId: string;
  formName: string;
  fieldId: string;
  fieldLabel: string;
  value: string;
  sourcePage: number;
};

export type PreflightConflict = {
  id: string;
  ruleId: string;
  severity: PreflightSeverity;
  status: PreflightStatus;
  summary: string;
  detail: string;
  fields: PreflightFieldRef[];
};

type Props = {
  packetId: string;
  packetLabel: string;
  conflicts: PreflightConflict[];
  reviewer?: string;
};

const SEVERITY_RANK: Record<PreflightSeverity, number> = { high: 0, medium: 1, low: 2 };

const SEVERITY_CLASS: Record<PreflightSeverity, string> = {
  high: "bg-red-100 text-red-800",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-slate-100 text-slate-700",
};

const ACTION_CLASS =
  "rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50";

const FILTERS = ["open", "all"] as const;
type Filter = (typeof FILTERS)[number];

export default function PreflightPanel({
  packetId,
  packetLabel,
  conflicts,
  reviewer = "demo.reviewer@casepilot",
}: Props) {
  const [statuses, setStatuses] = useState<Record<string, PreflightStatus>>(() =>
    Object.fromEntries(conflicts.map((c) => [c.id, c.status])),
  );
  const [filter, setFilter] = useState<Filter>("open");

  const rows = useMemo(() => {
    const merged = conflicts.map((c) => ({ ...c, status: statuses[c.id] ?? c.status }));
    const visible = filter === "open" ? merged.filter((c) => c.status === "open") : merged;
    return visible.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
  }, [conflicts, statuses, filter]);

  const openCount = conflicts.filter((c) => (statuses[c.id] ?? c.status) === "open").length;

  function mark(id: string, status: PreflightStatus) {
    setStatuses((prev) => ({ ...prev, [id]: status }));
  }

  return (
    <section
      data-testid="preflight-panel"
      data-packet-id={packetId}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Packet preflight</h2>
          <p data-testid="preflight-packet-label" className="text-sm text-slate-600">
            {packetLabel}
          </p>
        </div>
        <p data-testid="preflight-conflict-count" className="text-sm font-medium text-slate-700">
          {openCount} open / {conflicts.length} flagged
        </p>
      </header>

      <p className="mt-2 text-xs text-slate-500">
        Deterministic cross-form checks. Flags are proposals for {reviewer}; nothing is filed,
        submitted, or sent from this screen.
      </p>

      <div className="mt-4 flex gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            data-testid={`preflight-filter-${f}`}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={filter === f ? `${ACTION_CLASS} bg-slate-900 text-white hover:bg-slate-800` : ACTION_CLASS}
          >
            {f === "open" ? "Open flags" : "All flags"}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p data-testid="preflight-empty" className="mt-4 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">
          No {filter === "open" ? "open " : ""}flags — every seeded rule passed for this packet.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((c) => (
            <li
              key={c.id}
              data-testid={`conflict-card-${c.id}`}
              className="rounded-lg border border-slate-200 p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-testid={`conflict-severity-${c.id}`}
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${SEVERITY_CLASS[c.severity]}`}
                >
                  {c.severity}
                </span>
                <span
                  data-testid={`conflict-status-${c.id}`}
                  className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                >
                  {c.status}
                </span>
                <span className="text-xs text-slate-400">{c.ruleId}</span>
              </div>
              <p className="mt-2 text-sm font-medium text-slate-900">{c.summary}</p>
              <p className="text-sm text-slate-600">{c.detail}</p>
              <ul data-testid={`conflict-fields-${c.id}`} className="mt-3 space-y-1">
                {c.fields.map((f, i) => (
                  <li
                    key={`${f.formId}-${f.fieldId}`}
                    data-testid={`conflict-field-${c.id}-${i}`}
                    className="rounded bg-slate-50 px-2 py-1 text-xs text-slate-700"
                  >
                    <span className="font-medium text-slate-900">
                      {f.formName} · {f.fieldLabel}
                    </span>{" "}
                    = &ldquo;{f.value}&rdquo;{" "}
                    <span className="text-slate-400">(source p.{f.sourcePage})</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  data-testid={`resolve-conflict-${c.id}`}
                  onClick={() => mark(c.id, "resolved")}
                  className={ACTION_CLASS}
                >
                  Mark resolved
                </button>
                <button
                  type="button"
                  data-testid={`dismiss-conflict-${c.id}`}
                  onClick={() => mark(c.id, "dismissed")}
                  className={ACTION_CLASS}
                >
                  Dismiss flag
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-xs text-slate-400">
        Status changes are optimistic local state until the reviewer-authenticated
        POST /api/preflight/conflicts/[id] endpoint lands.
      </p>
    </section>
  );
}
