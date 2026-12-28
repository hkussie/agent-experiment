"use client";

import { useState } from "react";

export type RunStepView = {
  id: string;
  label: string;
  value?: string;
  resolvedValue?: string;
  required?: boolean;
  checked?: boolean;
};

export type FormSpecView = {
  id?: string;
  agency?: string;
  formNumber: string;
  editionDate: string;
  supersededBy?: string | null;
  supersededByEdition?: string | null;
};

export type RunSheetView = {
  id: string;
  caseId?: string;
  generatedAt?: string;
  status?: string;
  pinnedEditionDate?: string;
  editionDate?: string;
  steps: RunStepView[];
};

export type RunSheetPanelProps = {
  runSheet: RunSheetView;
  formSpec: FormSpecView;
  caseTitle?: string;
};

export default function RunSheetPanel({ runSheet, formSpec, caseTitle }: RunSheetPanelProps) {
  const [checked, setChecked] = useState<Record<string, boolean>>(() =>
    runSheet.steps.reduce<Record<string, boolean>>((acc, step) => {
      acc[step.id] = Boolean(step.checked);
      return acc;
    }, {}),
  );

  const pinnedEdition = runSheet.pinnedEditionDate ?? runSheet.editionDate ?? formSpec.editionDate;
  const editionChanged = pinnedEdition !== formSpec.editionDate;
  const supersededBy = formSpec.supersededByEdition ?? formSpec.supersededBy ?? null;
  const doneCount = runSheet.steps.filter((s) => checked[s.id]).length;
  const openRequired = runSheet.steps.filter((s) => s.required !== false && !checked[s.id]).length;

  return (
    <section data-testid="runsheet-panel" className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Run sheet · human executed</p>
          <h2 data-testid="runsheet-title" className="text-lg font-semibold text-slate-900">
            {formSpec.agency ? `${formSpec.agency} · ` : ""}
            {formSpec.formNumber}
          </h2>
          <p className="text-sm text-slate-600">{caseTitle ?? runSheet.caseId ?? "Case"}</p>
        </div>
        <div className="text-right text-xs text-slate-500">
          <p data-testid="runsheet-edition">Edition {formSpec.editionDate}</p>
          {runSheet.generatedAt ? <p>Generated {runSheet.generatedAt.slice(0, 10)}</p> : null}
        </div>
      </header>

      {supersededBy ? (
        <p data-testid="runsheet-superseded-banner" role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
          Edition {formSpec.editionDate} was superseded by {supersededBy}. Do not file from this run sheet — regenerate against the newer edition.
        </p>
      ) : null}

      {editionChanged ? (
        <p data-testid="runsheet-edition-warning" role="status" className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          This run sheet is pinned to edition {pinnedEdition}, but {formSpec.formNumber} now publishes edition {formSpec.editionDate}. Field values may no longer map — re-generate before filing.
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <span data-testid="runsheet-progress" className="font-medium text-slate-900">{doneCount} of {runSheet.steps.length} steps checked</span>
        <span data-testid="runsheet-remaining" className="text-slate-600">{openRequired} required step(s) open</span>
        <button type="button" data-testid="runsheet-reset" onClick={() => setChecked({})} className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50">
          Reset checkoff
        </button>
      </div>

      <ol data-testid="runsheet-steps" className="mt-4 space-y-2">
        {runSheet.steps.map((step) => {
          const isChecked = Boolean(checked[step.id]);
          const value = step.resolvedValue ?? step.value ?? "";
          return (
            <li key={step.id}>
              <label data-testid={`runsheet-step-${step.id}`} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${isChecked ? "border-emerald-300 bg-emerald-50" : "border-slate-200 bg-white"}`}>
                <input type="checkbox" data-testid={`runsheet-step-checkbox-${step.id}`} checked={isChecked} onChange={(e) => setChecked((prev) => ({ ...prev, [step.id]: e.target.checked }))} className="mt-0.5 h-4 w-4 accent-emerald-600" />
                <span className="flex-1">
                  <span className="block font-medium text-slate-900">{step.label}</span>
                  {value ? <span data-testid={`runsheet-step-value-${step.id}`} className="mt-1 block font-mono text-xs text-slate-700">{value}</span> : null}
                </span>
                {step.required !== false ? <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">required</span> : null}
              </label>
            </li>
          );
        })}
      </ol>

      <p data-testid="runsheet-human-notice" className="mt-4 text-xs text-slate-500">
        CasePilot never submits to a government portal. Checkoff state is local to this preview; a preparer executes each step and logs the outcome (future: POST /api/runsheet/[id]/attempt).
      </p>
    </section>
  );
}
