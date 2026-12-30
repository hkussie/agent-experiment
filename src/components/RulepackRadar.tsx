"use client";

/**
 * RulepackRadar — client island for per-case rule exposure.
 *
 * Exposures arrive already resolved by the pure helpers in `src/lib/rules.ts`
 * (`resolveVersionAt`, `diffRevisions`, `exposureFor`); this component only
 * renders. It never computes exposure itself — that stays a deterministic
 * server-side function so Playwright can assert exact output, and so the same
 * code lifts into a route handler (`GET /api/cases/[id]/exposure`) later.
 *
 * State kept here is view state only (filter, expanded rows, copy feedback).
 * A future "flag for review" write belongs behind a lib/ helper backed by the
 * append-only Postgres table `case_review_flag(case_id, rulepack_id,
 * flagged_by, flagged_at)` and a role-checked server action under
 * src/app/api/rulepacks/**, gated by the fake session helper. Nothing is ever
 * auto-submitted from this UI — drafts are proposals.
 */

import { useState } from "react";

export type RuleDiffLine = { kind: "added" | "removed"; text: string };

export type RulepackExposure = {
  rulepackId: string;
  rulepackName: string;
  jurisdiction: string;
  payerId: string;
  citation: string;
  /** Version pinned on the case at submission time. */
  pinnedVersion: string;
  /** Version in force today (max effective_from <= now). */
  currentVersion: string;
  effectiveFrom: string;
  state: "current" | "stale" | "superseded";
  diff: RuleDiffLine[];
};

const STATE_LABEL: Record<RulepackExposure["state"], string> = {
  current: "Current version",
  stale: "Stale — new revision in force",
  superseded: "Superseded",
};

type Props = { caseId: string; exposures: RulepackExposure[] };

export default function RulepackRadar({ caseId, exposures }: Props) {
  const [onlyAttention, setOnlyAttention] = useState(false);
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [copied, setCopied] = useState<string | null>(null);

  const attentionCount = exposures.filter((e) => e.state !== "current").length;
  const visible = onlyAttention ? exposures.filter((e) => e.state !== "current") : exposures;

  const toggle = (id: string) =>
    setOpenIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  async function copyCitation(e: RulepackExposure) {
    try {
      await navigator.clipboard.writeText(`${e.rulepackName} v${e.currentVersion} — ${e.citation}`);
      setCopied(e.rulepackId);
    } catch {
      setCopied(null);
    }
  }

  return (
    <section data-testid="rulepack-radar" data-case-id={caseId} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Rulepack Radar</h2>
          <p className="mt-1 text-sm text-slate-600">
            Rule version in force at submission versus today. Review is advisory — CasePilot never files for you.
          </p>
        </div>
        <p data-testid="radar-attention-count" className="rounded-full bg-amber-50 px-3 py-1 text-sm font-medium text-amber-800">
          {attentionCount} of {exposures.length} need attention
        </p>
      </div>

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          data-testid="radar-filter-all"
          onClick={() => setOnlyAttention(false)}
          aria-pressed={!onlyAttention}
          className={`rounded-md px-3 py-1 text-sm ${!onlyAttention ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}
        >
          All rules
        </button>
        <button
          type="button"
          data-testid="radar-filter-attention"
          onClick={() => setOnlyAttention(true)}
          aria-pressed={onlyAttention}
          className={`rounded-md px-3 py-1 text-sm ${onlyAttention ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"}`}
        >
          Needs attention
        </button>
      </div>

      {visible.length === 0 ? (
        <p data-testid="radar-empty" className="mt-4 text-sm text-slate-500">
          No rulepacks match this filter.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {visible.map((e) => {
            const isOpen = openIds.includes(e.rulepackId);
            return (
              <li
                key={e.rulepackId}
                data-testid={`rulepack-card-${e.rulepackId}`}
                className="rounded-lg border border-slate-200 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-slate-900">{e.rulepackName}</p>
                    <p className="text-xs text-slate-500">
                      {e.jurisdiction} · payer {e.payerId} · effective {e.effectiveFrom}
                    </p>
                  </div>
                  <span
                    data-testid={`rulepack-state-${e.rulepackId}`}
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      e.state === "current" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                    }`}
                  >
                    {STATE_LABEL[e.state]}
                  </span>
                </div>

                <p data-testid={`rulepack-version-${e.rulepackId}`} className="mt-2 text-sm text-slate-700">
                  Case pinned v{e.pinnedVersion} → in force v{e.currentVersion}
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid={`toggle-diff-${e.rulepackId}`}
                    onClick={() => toggle(e.rulepackId)}
                    aria-expanded={isOpen}
                    className="rounded-md border border-slate-300 px-3 py-1 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    {isOpen ? "Hide change diff" : "Show change diff"}
                  </button>
                  <button
                    type="button"
                    data-testid={`copy-citation-${e.rulepackId}`}
                    onClick={() => void copyCitation(e)}
                    className="rounded-md border border-slate-300 px-3 py-1 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    {copied === e.rulepackId ? "Citation copied" : "Copy citation"}
                  </button>
                </div>

                {isOpen && (
                  <div data-testid={`diff-panel-${e.rulepackId}`} className="mt-3 rounded-md bg-slate-50 p-3">
                    {e.diff.length === 0 ? (
                      <p className="text-sm text-slate-600">No textual changes between these revisions.</p>
                    ) : (
                      <ul className="space-y-1 font-mono text-xs">
                        {e.diff.map((line, i) => (
                          <li
                            key={`${e.rulepackId}-${i}`}
                            data-testid={`diff-line-${e.rulepackId}-${i}`}
                            className={line.kind === "added" ? "text-emerald-700" : "text-rose-700"}
                          >
                            {line.kind === "added" ? "+ " : "- "}
                            {line.text}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p data-testid={`rulepack-citation-${e.rulepackId}`} className="mt-2 text-xs text-slate-500">
                      Source: {e.citation}
                    </p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
