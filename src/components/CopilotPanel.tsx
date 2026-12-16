"use client";

import { useState } from "react";
import { generateDraft, type DraftResult } from "@/lib/copilot";
import type { Case, Template } from "@/lib/types";

// Fact-Ledger Drafting: every sentence must cite a ledger fact; uncited sentences are
// flagged, never hidden, and nothing is submittable from here (invariant #1).
// Persistence note: ledger facts and the append-only DRAFT_VERSIONS audit trail belong in
// lib/fact-ledger.ts (array-behind-exports today, Postgres `facts` / `draft_versions` later).
// REVIEWER is a fake session helper — real auth is required before any `verifiedBy` is trusted.

type Props = { case: Case; templates: Template[] };
type LedgerFact = { id: string; label: string; sourceDocId: string; pageSpan: string; quote: string; confidence: number };
type ReviewedSentence = { index: number; text: string; citations: LedgerFact[] };

const REVIEWER = "unverified-reviewer (fake session)";

function buildLedger(c: Case): LedgerFact[] {
  const applicant: LedgerFact = { id: `${c.id}-applicant`, label: "Applicant of record", sourceDocId: "intake-form", pageSpan: "p.1", quote: c.applicant, confidence: 0.99 };
  return [
    applicant,
    ...c.checklist
      .filter((i) => i.done)
      .map((i, n) => ({
        id: `${c.id}-fact-${n + 1}`,
        label: i.label,
        sourceDocId: `evidence-${n + 1}`,
        pageSpan: `p.${n + 2}`,
        quote: i.label,
        confidence: 0.92,
      })),
  ];
}

function attachCitations(body: string, facts: LedgerFact[]): ReviewedSentence[] {
  return body
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((text, index) => {
      const lower = text.toLowerCase();
      const citations = facts.filter((f) => f.quote.length > 3 && lower.includes(f.quote.toLowerCase()));
      return { index, text, citations };
    });
}

export default function CopilotPanel({ case: caseRecord, templates }: Props) {
  const [draft, setDraft] = useState<DraftResult | null>(null);
  const [status, setStatus] = useState<"idle" | "generating" | "error">("idle");
  const facts = buildLedger(caseRecord);
  const sentences = draft ? attachCitations(draft.body, facts) : [];
  const unsourced = sentences.filter((s) => s.citations.length === 0).length;

  async function onGenerate() {
    setStatus("generating");
    try {
      setDraft(await generateDraft(caseRecord, templates));
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  return (
    <section data-testid="copilot-panel" className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Copilot draft</h2>
        <span data-testid="reviewer-badge" className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">Reviewer: {REVIEWER}</span>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Proposals only — every sentence is checked against the case fact ledger, and uncited sentences are flagged.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <button data-testid="generate-draft-button" type="button" onClick={onGenerate} disabled={status === "generating"} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50">
          {status === "generating" ? "Drafting…" : "Generate draft"}
        </button>
        <button data-testid="submit-draft-button" type="button" disabled className="cursor-not-allowed rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-500">
          Submit draft (locked)
        </button>
      </div>

      {status === "error" && (
        <p data-testid="copilot-error" className="mt-3 text-sm text-red-600">Draft generation failed. Nothing was saved.</p>
      )}

      {draft && (
        <div data-testid="draft-output" className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 data-testid="draft-headline" className="font-semibold text-slate-900">{draft.headline}</h3>
            <span data-testid="draft-confidence" className="rounded-full bg-white px-2 py-1 text-xs text-slate-600">
              {draft.confidence.replace("_", " ")}
            </span>
          </div>
          <ol data-testid="draft-body" className="mt-3 space-y-2 text-sm text-slate-800">
            {sentences.map((s) => (
              <li key={s.index} data-testid={`draft-sentence-${s.index}`} className="flex flex-wrap items-baseline gap-2">
                <span className={s.citations.length > 0 ? "" : "rounded bg-amber-100 px-1"}>{s.text}</span>
                {s.citations.length > 0 ? (
                  <span data-testid={`draft-citations-${s.index}`} className="flex flex-wrap gap-1">
                    {s.citations.map((f) => (
                      <span key={f.id} data-testid={`citation-${s.index}-${f.id}`} className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                        {f.sourceDocId} {f.pageSpan}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span data-testid={`draft-sentence-flagged-${s.index}`} className="rounded-full bg-amber-200 px-2 py-0.5 text-xs font-medium text-amber-900">
                    unsourced — delete or attach evidence
                  </span>
                )}
              </li>
            ))}
          </ol>
          <p data-testid="unsourced-count" className="mt-3 text-xs text-slate-600">
            {unsourced} unsourced sentence(s) of {sentences.length}
          </p>
          <p data-testid="not-submittable-notice" className="mt-1 text-xs font-medium text-slate-500">
            Human-in-the-loop: submission stays locked until a reviewer verifies every cited fact.
          </p>
        </div>
      )}

      <div data-testid="fact-ledger" className="mt-5">
        <h3 className="text-sm font-semibold text-slate-900">Fact ledger ({facts.length})</h3>
        <ul className="mt-2 space-y-1 text-xs text-slate-600">
          {facts.map((f) => (
            <li key={f.id} data-testid={`ledger-fact-${f.id}`} className="flex flex-wrap gap-2">
              <span className="font-medium text-slate-800">{f.label}</span>
              <span>{f.sourceDocId} · {f.pageSpan}</span>
              <span>{Math.round(f.confidence * 100)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
