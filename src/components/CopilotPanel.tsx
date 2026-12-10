"use client";

import { useMemo, useState } from "react";
import { generateDraft, policyRef } from "@/lib/copilot";
import { CASES, TEMPLATES } from "@/lib/data";
import type { Case, Template } from "@/lib/types";

type CitationView = {
  policyLabel: string;
  editionLabel: string;
  superseded: boolean;
};

type DraftView = {
  headline: string;
  body: string;
  confidence: string;
  citations: CitationView[];
};

type CopilotPanelProps = {
  caseId: string;
  caseData?: Case;
  templates?: Template[];
};

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function readCitation(raw: unknown, index: number): CitationView {
  const outer = record(raw);
  const versionId = text(outer.policyVersionId) ?? text(outer.policy_version_id);
  const ref = versionId ? policyRef(versionId) : undefined;
  if (ref) {
    return {
      policyLabel: ref.label,
      editionLabel: ref.edition ? `edition ${ref.edition}` : "edition unknown",
      superseded: ref.superseded,
    };
  }
  const policy = record(outer.policyVersion ?? outer.policy);
  const policyNo =
    text(outer.policyNo) ??
    text(outer.policy_no) ??
    text(policy.policyNo) ??
    text(policy.policy_no) ??
    versionId ??
    text(policy.id) ??
    `policy-${index}`;
  const payer = text(outer.payer) ?? text(policy.payer) ?? "Payer";
  const edition = text(outer.edition) ?? text(policy.edition) ?? "unknown";
  return {
    policyLabel: `${payer} · ${policyNo}`,
    editionLabel: `edition ${edition}`,
    superseded: outer.superseded === true || policy.superseded === true || outer.verdict === "superseded",
  };
}

function readDraft(raw: unknown): DraftView {
  const value = record(raw);
  return {
    headline: text(value.headline) ?? "Draft proposal",
    body: text(value.body) ?? "",
    confidence: text(value.confidence) ?? "draft",
    citations: Array.isArray(value.citations) ? value.citations.map(readCitation) : [],
  };
}

export default function CopilotPanel({ caseId, caseData, templates }: CopilotPanelProps) {
  const resolvedCase = useMemo(
    () => caseData ?? CASES.find((c) => c.id === caseId),
    [caseData, caseId],
  );
  const resolvedTemplates = useMemo(() => templates ?? TEMPLATES, [templates]);

  const [draft, setDraft] = useState<DraftView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!resolvedCase || resolvedTemplates.length === 0) {
      setError("Could not load this case. Try again.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await generateDraft(resolvedCase, resolvedTemplates);
      setDraft(readDraft(result as unknown));
    } catch {
      setError("Could not generate a draft. Try again.");
    } finally {
      setLoading(false);
    }
  }

  const drifted = draft?.citations.some((c) => c.superseded) ?? false;

  return (
    <section data-testid="copilot-panel" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Case copilot</h2>
      <p className="mt-1 text-sm text-slate-600">
        Drafts are proposals only — every sentence stays pinned to the policy version it cites.
      </p>
      <button
        data-testid="generate-draft-button"
        type="button"
        onClick={run}
        disabled={loading}
        className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {loading ? "Drafting…" : "Generate draft"}
      </button>

      {error ? (
        <p data-testid="draft-error" className="mt-3 text-sm text-red-600">
          {error}
        </p>
      ) : null}

      {draft ? (
        <article data-testid="draft-output" className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <h3 data-testid="draft-headline" className="text-sm font-semibold text-slate-900">
            {draft.headline}
          </h3>
          <pre data-testid="draft-body" className="mt-2 whitespace-pre-wrap font-mono text-xs text-slate-700">
            {draft.body}
          </pre>
          <p data-testid="draft-confidence" className="mt-3 text-xs uppercase tracking-wide text-amber-700">
            {draft.confidence}
          </p>
          <ul data-testid="draft-citations" className="mt-3 space-y-2">
            {draft.citations.map((citation, index) => (
              <li
                key={`${citation.policyLabel}-${index}`}
                data-testid={`draft-citation-${index}`}
                className="rounded border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
              >
                <span data-testid={`citation-policy-${index}`} className="font-medium text-slate-900">
                  {citation.policyLabel}
                </span>
                <span data-testid={`citation-edition-${index}`} className="ml-2 text-slate-500">
                  {citation.editionLabel}
                </span>
                {citation.superseded ? (
                  <span data-testid={`citation-superseded-${index}`} className="ml-2 font-semibold text-red-600">
                    superseded — revalidate
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          {drifted ? (
            <p data-testid="policy-drift-banner" className="mt-3 rounded bg-red-50 px-3 py-2 text-xs text-red-700">
              A cited policy was superseded mid-case. Revalidate this draft before use.
            </p>
          ) : null}
        </article>
      ) : null}
    </section>
  );
}
