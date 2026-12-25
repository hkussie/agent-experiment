"use client";

import { useMemo, useState } from "react";
import { RULE_SETS, screenCase, type ScreenResult } from "@/lib/eligibility";

type RescreenPanelProps = {
  caseId: string;
  caseTitle: string;
};

const OUTCOME_STYLES: Record<string, string> = {
  eligible: "bg-emerald-100 text-emerald-800",
  ineligible: "bg-rose-100 text-rose-800",
  needs_review: "bg-amber-100 text-amber-800",
};

function lastRun(runs: ScreenResult[]): ScreenResult | null {
  return runs.length > 0 ? runs[runs.length - 1]! : null;
}

function draftMemo(next: ScreenResult, prev: ScreenResult | null, version: number, caseTitle: string): string {
  const change =
    prev === null
      ? `Initial screen under rule set v${version}.`
      : prev.outcome === next.outcome
        ? `Outcome unchanged under rule set v${version} (${next.outcome}).`
        : `Outcome FLIPPED under rule set v${version}: ${prev.outcome} -> ${next.outcome}.`;
  return [
    "RE-SCREEN CHANGE MEMO - DRAFT",
    "",
    `Case: ${caseTitle}`,
    change,
    `Result hash: ${next.resultHash}`,
    "",
    "Deterministic evaluator output. This memo is a proposal for a caseworker to review and edit; nothing is filed automatically.",
  ].join("\n");
}

export default function RescreenPanel({ caseId, caseTitle }: RescreenPanelProps) {
  const ruleSets = useMemo(() => [...RULE_SETS].sort((a, b) => a.version - b.version), []);
  const [ruleSetId, setRuleSetId] = useState<string>(ruleSets.length > 0 ? ruleSets[ruleSets.length - 1]!.id : "");
  const [runs, setRuns] = useState<ScreenResult[]>([]);
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);

  const current = lastRun(runs);
  const previous = runs.length > 1 ? runs[runs.length - 2]! : null;
  const flipped = previous !== null && current !== null && previous.outcome !== current.outcome;
  const selectedVersion = ruleSets.find((r) => r.id === ruleSetId)?.version ?? 0;

  async function handleRescreen() {
    const set = ruleSets.find((r) => r.id === ruleSetId);
    if (!set) return;
    setBusy(true);
    const prev = lastRun(runs);
    const result = await screenCase(caseId, set.id);
    setRuns((history) => [...history, result]);
    setMemo(draftMemo(result, prev, set.version, caseTitle));
    setBusy(false);
  }

  return (
    <section data-testid="rescreen-panel" className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <header className="mb-4">
        <h2 className="text-lg font-semibold text-slate-900">Rule-release re-screen</h2>
        <p className="text-sm text-slate-600">
          Deterministic eligibility evaluation against a versioned rule set. Proposals only — nothing is filed automatically.
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <label htmlFor="rescreen-ruleset" className="text-xs font-medium text-slate-600">
          Rule set
          <select
            id="rescreen-ruleset"
            data-testid="rescreen-ruleset-select"
            value={ruleSetId}
            onChange={(e) => setRuleSetId(e.target.value)}
            className="mt-1 block rounded border border-slate-300 px-2 py-1 text-sm text-slate-900"
          >
            {ruleSets.map((rs) => (
              <option key={rs.id} value={rs.id}>
                v{rs.version} — {rs.id}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          data-testid="rescreen-run-button"
          onClick={handleRescreen}
          disabled={busy || ruleSets.length === 0}
          className="rounded bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-50"
        >
          {busy ? "Re-screening…" : "Re-screen case"}
        </button>
        <button
          type="button"
          data-testid="rescreen-send-button"
          disabled
          title="Human approval required — CasePilot never files to a county portal automatically"
          className="rounded border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-400"
        >
          Send memo (requires approval)
        </button>
      </div>

      {current === null ? (
        <p data-testid="rescreen-empty" className="mt-4 text-sm text-slate-500">
          No screen runs yet for this case.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          <div data-testid="rescreen-result" className="rounded border border-slate-200 p-3">
            <p className="text-xs uppercase tracking-wide text-slate-500">Outcome under v{selectedVersion}</p>
            <p
              data-testid="rescreen-outcome"
              className={`mt-1 inline-block rounded px-2 py-1 text-sm font-semibold ${
                OUTCOME_STYLES[current.outcome] ?? "bg-slate-100 text-slate-700"
              }`}
            >
              {current.outcome}
            </p>
            <p data-testid="rescreen-result-hash" className="mt-2 font-mono text-xs text-slate-500">
              hash: {current.resultHash}
            </p>
          </div>

          <div
            data-testid="rescreen-diff"
            className={`rounded border p-3 text-sm ${
              flipped ? "border-rose-300 bg-rose-50 text-rose-800" : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            {flipped && previous !== null ? (
              <p data-testid="rescreen-flip">
                Outcome changed: {previous.outcome} → {current.outcome}
              </p>
            ) : (
              <p data-testid="rescreen-no-flip">
                {previous === null ? "First run for this case — no prior run to diff." : "Outcome unchanged vs the previous run."}
              </p>
            )}
          </div>

          <ul data-testid="rescreen-citations" className="space-y-1 text-sm">
            {current.citations.map((c) => (
              <li key={c.ruleKey} data-testid={`rescreen-citation-${c.ruleKey}`} className="flex gap-2">
                <span className={c.passed ? "text-emerald-600" : "text-rose-600"}>{c.passed ? "✓" : "✕"}</span>
                <span className="text-slate-700">
                  {c.ruleKey} — {c.citation}
                </span>
              </li>
            ))}
          </ul>

          {memo !== "" && (
            <div>
              <label htmlFor="rescreen-memo" className="text-xs font-medium text-slate-600">
                Change memo (draft)
              </label>
              <textarea
                id="rescreen-memo"
                data-testid="rescreen-memo"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                rows={6}
                className="mt-1 w-full rounded border border-slate-300 p-2 font-mono text-xs text-slate-800"
              />
              <p data-testid="rescreen-memo-status" className="mt-1 text-xs text-slate-500">
                Status: draft — requires caseworker review before sending.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
