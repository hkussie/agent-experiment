"use client";

import { useState } from "react";
import { draftAppeal, type AppealDraft, type Denial } from "@/lib/denials";

type Props = {
  denial: Denial;
};

const CONFIDENCE_LABEL: Record<AppealDraft["confidence"], string> = {
  draft: "draft — coder review recommended",
  review_recommended: "review_recommended — coder review required",
};

export default function AppealWorkbench({ denial }: Props) {
  const [pastedText, setPastedText] = useState(denial.denialText);
  const [draft, setDraft] = useState<AppealDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleGenerate() {
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      const result = await draftAppeal(denial, pastedText);
      setDraft(result);
    } catch {
      setError("Draft generation failed. Check the denial text and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft.body);
      setCopied(true);
    } catch {
      setError("Clipboard is unavailable in this browser; copy from the draft pane instead.");
    }
  }

  return (
    <section
      data-testid="appeal-workbench"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Appeal workbench</h2>
        <span data-testid="denial-meta" className="text-xs text-slate-500">
          {denial.payer} · CARC {denial.carcCode} · RARC {denial.rarcCode} · denied $
          {(denial.deniedAmountCents / 100).toFixed(2)}
        </span>
      </header>

      <label
        htmlFor="denial-text"
        className="mt-4 block text-sm font-medium text-slate-700"
      >
        Pasted denial text (de-identified)
      </label>
      <textarea
        id="denial-text"
        data-testid="denial-text-input"
        value={pastedText}
        onChange={(event) => setPastedText(event.target.value)}
        rows={5}
        className="mt-1 w-full rounded-lg border border-slate-300 p-3 font-mono text-sm text-slate-800"
      />

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-testid="generate-appeal-draft-button"
          onClick={handleGenerate}
          disabled={busy || pastedText.trim().length === 0}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy ? "Drafting…" : "Generate appeal draft"}
        </button>
        {draft ? (
          <button
            type="button"
            data-testid="copy-draft-button"
            onClick={handleCopy}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700"
          >
            {copied ? "Copied" : "Copy draft"}
          </button>
        ) : null}
        <p data-testid="human-review-note" className="text-xs text-slate-500">
          Drafts are proposals for a certified coder — nothing is submitted to a payer portal.
        </p>
      </div>

      {error ? (
        <p data-testid="draft-error" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      ) : null}

      {draft ? (
        <article
          data-testid="draft-output"
          className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4"
        >
          <h3 data-testid="draft-headline" className="text-sm font-semibold text-slate-900">
            {draft.headline}
          </h3>
          <p data-testid="draft-confidence" className="mt-1 text-xs font-medium text-slate-600">
            {CONFIDENCE_LABEL[draft.confidence]} · {draft.generatedAt}
          </p>
          <pre
            data-testid="draft-body"
            className="mt-3 whitespace-pre-wrap break-words font-mono text-xs text-slate-800"
          >
            {draft.body}
          </pre>
          <div data-testid="citations-list" className="mt-4 border-t border-slate-200 pt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Policy citations
            </p>
            <ul className="mt-2 space-y-2">
              {draft.citations.map((citation) => (
                <li
                  key={citation.clauseId}
                  data-testid={`citation-${citation.clauseId}`}
                  className="rounded border border-slate-200 bg-white p-2 text-xs text-slate-700"
                >
                  <span className="font-semibold">{citation.label}</span>
                  <span className="mt-1 block text-slate-600">{citation.quote}</span>
                </li>
              ))}
            </ul>
          </div>
        </article>
      ) : null}
    </section>
  );
}
