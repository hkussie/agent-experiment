"use client";

import { useState, useTransition } from "react";
import { CASES, TEMPLATES } from "@/lib/data";
import { generateDraft, type DraftResult } from "@/lib/copilot";

export default function CopilotPanel({ caseId }: { caseId: string }) {
  const [draft, setDraft] = useState<DraftResult | null>(null);
  const [isPending, startTransition] = useTransition();
  const c = CASES.find((x) => x.id === caseId);

  if (!c) return null;

  const onGenerate = () => {
    startTransition(() => {
      generateDraft(c, TEMPLATES).then(setDraft);
    });
  };

  return (
    <section className="rounded-xl border bg-white p-5" data-testid="copilot-panel">
      <h2 className="mb-3 text-lg font-semibold">Copilot</h2>
      <p className="mb-4 text-sm text-stone-600">
        Generate a first-pass draft from the checklist and case data. Nothing is submitted without analyst sign-off.
      </p>
      <button
        onClick={onGenerate}
        disabled={isPending}
        className="rounded-lg bg-stone-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-stone-700 disabled:opacity-50"
        data-testid="generate-draft-button"
      >
        {isPending ? "Drafting…" : "Generate draft"}
      </button>

      {draft && (
        <div className="mt-4 rounded-lg border border-stone-200 p-4" data-testid="draft-output">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-sm font-semibold" data-testid="draft-headline">
              {draft.headline}
            </div>
            <span
              className={`rounded-full px-2 py-1 text-xs ${
                draft.confidence === "review_recommended"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-green-100 text-green-800"
              }`}
              data-testid="draft-confidence"
            >
              {draft.confidence === "review_recommended" ? "review recommended" : "ready as draft"}
            </span>
          </div>
          <pre className="whitespace-pre-wrap text-xs text-stone-700" data-testid="draft-body">
            {draft.body}
          </pre>
        </div>
      )}
    </section>
  );
}
