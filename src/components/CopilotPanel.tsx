"use client";

import { useState } from "react";
import type { Case, Template } from "@/lib/types";
import { generateDraft } from "@/lib/copilot";
import { CASES, TEMPLATES } from "@/lib/data";

type Draft = Awaited<ReturnType<typeof generateDraft>>;

type CopilotPanelProps = {
  case?: Case;
  templates?: Template[];
  caseId?: string;
};

const CONFIDENCE_LABEL: Record<Draft["confidence"], string> = {
  draft: "Draft — analyst review required",
  review_recommended: "Review recommended",
};

export default function CopilotPanel({ case: caseProp, templates, caseId }: CopilotPanelProps) {
  const resolvedCase = caseProp ?? (caseId ? CASES.find((item) => item.id === caseId) : undefined);
  const availableTemplates = templates ?? TEMPLATES;

  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reviewed, setReviewed] = useState(false);

  const unsupported = draft?.unsupportedCount ?? 0;
  const blocked = Boolean(draft) && unsupported > 0;
  const ready = Boolean(draft) && !blocked && reviewed;

  async function onGenerate() {
    if (!resolvedCase) {
      setError("Draft generation failed. Nothing was submitted.");
      return;
    }
    setBusy(true);
    setError(null);
    setReviewed(false);
    setDraft(null);
    try {
      setDraft(await generateDraft(resolvedCase, availableTemplates));
    } catch {
      setError("Draft generation failed. Nothing was submitted.");
    } finally {
      setBusy(false);
    }
  }

  if (!resolvedCase) return null;

  return (
    <section data-testid="copilot-panel" className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Copilot draft</h2>
          <p className="mt-1 max-w-md text-sm text-slate-600">
            Citation-ledger mode: every sentence carries a source or is gated out of “ready”.
            Drafts are proposals — nothing is submitted for you.
          </p>
        </div>
        <button
          type="button"
          data-testid="generate-draft-button"
          onClick={onGenerate}
          disabled={busy}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
        >
          {busy ? "Generating…" : "Generate draft"}
        </button>
      </div>

      {error && (
        <p data-testid="draft-error" className="mt-4 text-sm text-red-600">
          {error}
        </p>
      )}

      {draft && (
        <div data-testid="draft-output" className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <h3 data-testid="draft-headline" className="text-base font-semibold text-slate-900">
              {draft.headline}
            </h3>
            <span
              data-testid="draft-confidence"
              className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800"
            >
              {CONFIDENCE_LABEL[draft.confidence]}
            </span>
            <span
              data-testid="unsupported-count"
              className={
                blocked
                  ? "rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700"
                  : "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700"
              }
            >
              {unsupported} unsupported {unsupported === 1 ? "sentence" : "sentences"}
            </span>
          </div>

          <div data-testid="draft-body" className="space-y-3">
            {draft.blocks.map((block, i) => (
              <div key={i} data-testid={`draft-block-${i}`} className="rounded-md border border-slate-100 bg-slate-50 p-3">
                <p data-testid={`draft-block-text-${i}`} className="whitespace-pre-wrap text-sm text-slate-800">
                  {block.text}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {block.citations.length === 0 ? (
                    <span
                      data-testid={`block-unsupported-${i}`}
                      className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700"
                    >
                      unverified — no source
                    </span>
                  ) : (
                    block.citations.map((cit, j) => (
                      <span
                        key={j}
                        data-testid="citation-chip"
                        title={cit.quoteSpan}
                        className="rounded bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800"
                      >
                        <span data-testid={`citation-chip-${cit.sourceId}`}>{cit.sourceId}</span>
                        {" · "}
                        <span className="italic">{cit.quoteSpan}</span>
                      </span>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                data-testid="review-checkbox"
                checked={reviewed}
                onChange={(e) => setReviewed(e.target.checked)}
                className="h-4 w-4"
              />
              I verified every citation
            </label>
            <span
              data-testid="ready-status"
              className={
                ready
                  ? "rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700"
                  : "rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600"
              }
            >
              {ready
                ? "Ready for reviewer sign-off"
                : blocked
                  ? "Blocked — unsupported sentences"
                  : "Not ready — review pending"}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
