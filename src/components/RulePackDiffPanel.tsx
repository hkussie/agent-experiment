"use client";

import { useState } from "react";

/**
 * View model produced by `src/lib/rule-packs.ts` (array adapter today, DB later).
 * Future storage shape:
 *   rule_packs(id, payer, version_label, effective_at, status)
 *   rule_clauses(id, pack_id, code, condition_json, citation_url)
 *   cases.rule_pack_id -> rule_packs.id, drafts.render_pack_id -> rule_packs.id
 * Packs are immutable once issued; only a new version is ever authored.
 */
export type RulePackClauseView = {
  id: string;
  code: string;
  condition: string;
  citationUrl: string;
};

export type RulePackDiffView = {
  packId: string;
  payer: string;
  versionLabel: string;
  effectiveAt: string;
  added: RulePackClauseView[];
  removed: RulePackClauseView[];
  retained: RulePackClauseView[];
};

type Props = {
  pinnedVersionLabel: string;
  pinnedEffectiveAt: string;
  diffs: RulePackDiffView[];
};

function ClauseList({
  title,
  testId,
  clauses,
}: {
  title: string;
  testId: string;
  clauses: RulePackClauseView[];
}) {
  if (clauses.length === 0) return null;
  return (
    <div data-testid={testId}>
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      <ul className="mt-1 space-y-1">
        {clauses.map((clause) => (
          <li
            key={clause.id}
            data-testid={`${testId}-${clause.id}`}
            className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-700"
          >
            <span className="font-mono font-semibold text-slate-900">{clause.code}</span>{" "}
            <span>{clause.condition}</span>{" "}
            <a
              href={clause.citationUrl}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-dotted text-slate-500 hover:text-slate-900"
            >
              citation
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function RulePackDiffPanel({ pinnedVersionLabel, pinnedEffectiveAt, diffs }: Props) {
  const [selectedId, setSelectedId] = useState(diffs[0]?.packId ?? "");
  const [open, setOpen] = useState(false);
  const selected = diffs.find((d) => d.packId === selectedId) ?? null;

  return (
    <section
      data-testid="rule-pack-diff-panel"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 className="text-sm font-semibold text-slate-900">Payer rule pack</h2>
      <p className="mt-1 text-xs text-slate-500">
        Case is pinned to{" "}
        <span data-testid="rule-pack-pinned-version" className="font-mono font-semibold text-slate-700">
          {pinnedVersionLabel}
        </span>{" "}
        (effective {pinnedEffectiveAt}). Rule packs are immutable once issued.
      </p>

      {diffs.length === 0 ? (
        <p data-testid="rule-pack-diff-empty" className="mt-4 text-xs text-slate-500">
          No newer rule pack is available for this payer, so there is nothing to diff.
        </p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="text-xs font-medium text-slate-600">
              Compare to
              <select
                data-testid="rule-pack-select"
                value={selectedId}
                onChange={(event) => setSelectedId(event.target.value)}
                className="mt-1 block rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900"
              >
                {diffs.map((diff) => (
                  <option key={diff.packId} value={diff.packId}>
                    {diff.versionLabel} (effective {diff.effectiveAt})
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              data-testid="rule-pack-diff-toggle"
              onClick={() => setOpen((value) => !value)}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
            >
              {open ? "Hide what changed" : "Show what changed"}
            </button>
          </div>

          {open && selected && (
            <div data-testid="rule-pack-diff-summary" className="mt-4 space-y-3">
              <p data-testid="rule-pack-diff-counts" className="text-xs font-medium text-slate-600">
                {selected.added.length} added, {selected.removed.length} removed,{" "}
                {selected.retained.length} unchanged versus {pinnedVersionLabel}
              </p>
              <ClauseList title="Added" testId="rule-pack-added" clauses={selected.added} />
              <ClauseList title="Removed" testId="rule-pack-removed" clauses={selected.removed} />
            </div>
          )}
        </>
      )}

      <p data-testid="rule-pack-diff-disclaimer" className="mt-4 text-[11px] leading-relaxed text-slate-500">
        The diff is a proposal for the analyst, nothing is filed automatically. Re-pinning a case is an
        audited write and stays disabled until analyst identity (auth) lands.
      </p>
    </section>
  );
}
