"use client";

import { useState } from "react";
import { type ReadinessItem, type RequirementStatus } from "@/lib/readiness";

type Filter = "all" | RequirementStatus;

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "fail", label: "Blocking" },
  { id: "unknown", label: "Unverified" },
  { id: "pass", label: "Passing" },
];

const STATUS_LABEL: Record<RequirementStatus, string> = {
  pass: "PASS",
  fail: "FAIL",
  unknown: "UNKNOWN",
};

const STATUS_CLASS: Record<RequirementStatus, string> = {
  pass: "bg-emerald-100 text-emerald-800 ring-emerald-300",
  fail: "bg-rose-100 text-rose-800 ring-rose-300",
  unknown: "bg-amber-100 text-amber-900 ring-amber-300",
};

function expiry(item: ReadinessItem): { text: string; tone: string } {
  const d = item.expiresInDays;
  if (d < 0) return { text: `expired ${Math.abs(d)}d ago`, tone: "text-rose-700 font-medium" };
  if (d === 0) return { text: "expires today", tone: "text-amber-700 font-medium" };
  if (d <= 30) return { text: `${d}d left`, tone: "text-amber-700" };
  return { text: `${d}d left`, tone: "text-slate-500" };
}

export default function ReadinessGate({ items }: { items: ReadinessItem[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);

  const counts: Record<RequirementStatus, number> = { pass: 0, fail: 0, unknown: 0 };
  for (const item of items) counts[item.status] += 1;

  const visible = filter === "all" ? items : items.filter((i) => i.status === filter);
  const blocked = counts.fail + counts.unknown > 0;

  return (
    <section
      data-testid="readiness-gate"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Readiness gate</h2>
          <p className="mt-1 text-sm text-slate-600">
            Deterministic pre-submission checks with cited sources and an expiry clock.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-[11px] uppercase tracking-wide">
          {(["pass", "fail", "unknown"] as RequirementStatus[]).map((s) => (
            <div
              key={s}
              data-testid={`readiness-count-${s}`}
              className={`rounded-lg px-3 py-1.5 ring-1 ${STATUS_CLASS[s]}`}
            >
              <div className="text-base font-semibold">{counts[s]}</div>
              <div>{s}</div>
            </div>
          ))}
        </div>
      </header>

      <p
        data-testid="readiness-submit-state"
        className={`mt-4 rounded-lg px-3 py-2 text-sm ${
          blocked ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800"
        }`}
      >
        {blocked
          ? "Submission blocked — resolve failing or unverified requirements first."
          : "All requirements pass. Human sign-off is still required before filing."}
      </p>

      <button
        type="button"
        data-testid="readiness-submit-button"
        disabled={blocked}
        className="mt-3 w-full rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        Submit packet (human review required)
      </button>

      <div className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            data-testid={`readiness-filter-${f.id}`}
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ${
              filter === f.id
                ? "bg-slate-900 text-white ring-slate-900"
                : "bg-white text-slate-600 ring-slate-300"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ul className="mt-4 space-y-2">
        {visible.map((item) => {
          const ex = expiry(item);
          const open = openId === item.requirementId;
          return (
            <li
              key={item.requirementId}
              data-testid={`readiness-item-${item.requirementId}`}
              className="rounded-lg border border-slate-200 p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-testid={`readiness-status-${item.requirementId}`}
                  className={`rounded px-2 py-0.5 text-[11px] font-bold ring-1 ${STATUS_CLASS[item.status]}`}
                >
                  {STATUS_LABEL[item.status]}
                </span>
                <span className="text-sm font-medium text-slate-900">{item.title}</span>
                <span className="ml-auto text-xs text-slate-500">
                  {item.citation.jurisdiction} · {item.citation.agencyOrPayer}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <span className="text-slate-500">Edition {item.citation.formEdition}</span>
                <span data-testid={`readiness-expiry-${item.requirementId}`} className={ex.tone}>
                  Valid to {item.citation.validTo} · {ex.text}
                </span>
                <a
                  data-testid={`readiness-source-${item.requirementId}`}
                  href={item.citation.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-sky-700 underline"
                >
                  Source
                </a>
                <button
                  type="button"
                  data-testid={`readiness-toggle-${item.requirementId}`}
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : item.requirementId)}
                  className="font-medium text-slate-600 underline"
                >
                  {open ? "Hide detail" : "Detail"}
                </button>
              </div>
              {open && (
                <div
                  data-testid={`readiness-detail-${item.requirementId}`}
                  className="mt-2 rounded bg-slate-50 p-2 text-xs text-slate-700"
                >
                  <p>{item.reason}</p>
                  <p className="mt-1">Evidence: {item.evidenceLabel ?? "none attached"}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {visible.length === 0 && (
        <p data-testid="readiness-empty" className="mt-3 text-sm text-slate-500">
          No requirements match this filter.
        </p>
      )}
    </section>
  );
}
