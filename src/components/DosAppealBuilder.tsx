"use client";

import { useMemo, useState } from "react";

export type DenialOption = {
  id: string;
  claimId: string;
  dateOfService: string;
  carcRarc: string;
};

export type PolicyOption = {
  id: string;
  policyNumber: string;
  version: string;
  effectiveFrom: string;
  effectiveTo?: string | null;
  sourceUrl?: string;
};

export type CitationView = { code: string; text: string; policyNumber?: string };

export type RevisionView = {
  id: string;
  denialId: string;
  policyId: string;
  status: string;
  authorId: string;
  createdAt: string;
  citations?: CitationView[];
};

export type AppendRevisionInput = { denialId: string; policyId: string; status: string };

export type DosAppealBuilderProps = {
  caseId: string;
  denials: DenialOption[];
  policyByDenial?: Record<string, PolicyOption | null | undefined>;
  citationsByDenial?: Record<string, CitationView[] | undefined>;
  initialRevisions?: RevisionView[];
  analystId?: string;
  appendRevision?: (input: AppendRevisionInput) => Promise<RevisionView>;
};

export default function DosAppealBuilder({
  caseId,
  denials,
  policyByDenial = {},
  citationsByDenial = {},
  initialRevisions = [],
  analystId = "analyst-demo",
  appendRevision,
}: DosAppealBuilderProps) {
  const [selectedId, setSelectedId] = useState(denials[0]?.id ?? "");
  const [revisions, setRevisions] = useState<RevisionView[]>(initialRevisions);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const denial = denials.find((d) => d.id === selectedId) ?? null;
  const policy = selectedId ? policyByDenial[selectedId] ?? null : null;
  const citations = selectedId ? citationsByDenial[selectedId] ?? [] : [];
  const timeline = useMemo(
    () => revisions.filter((r) => !selectedId || r.denialId === selectedId),
    [revisions, selectedId]
  );

  async function handleAppend() {
    if (!denial || !policy || !appendRevision || busy) return;
    setBusy(true);
    setError(null);
    try {
      const created = await appendRevision({ denialId: denial.id, policyId: policy.id, status: "draft" });
      setRevisions((prev) => [created, ...prev]);
    } catch {
      setError("Could not append the revision. Nothing was submitted to the payer.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section data-testid="dos-appeal-builder" data-case-id={caseId} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Policy-at-DOS appeal packet</h2>
        <span data-testid="builder-session" className="text-xs text-slate-500">Signed in as {analystId}</span>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Citations resolve to the payer policy version in effect on the date of service. Drafts are proposals — nothing is auto-submitted.
      </p>

      {denials.length === 0 ? (
        <p data-testid="no-denials" className="mt-4 rounded-md bg-slate-50 p-3 text-sm text-slate-600">
          No denials are linked to this case yet.
        </p>
      ) : (
        <>
          <label htmlFor="denial-select" className="mt-4 block text-xs font-medium uppercase tracking-wide text-slate-500">
            Denial
          </label>
          <select
            id="denial-select"
            data-testid="denial-select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
          >
            {denials.map((d) => (
              <option key={d.id} value={d.id}>
                {d.claimId} — DOS {d.dateOfService} — {d.carcRarc}
              </option>
            ))}
          </select>

          <div data-testid="policy-at-dos" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm">
            {policy ? (
              <>
                <div data-testid="policy-version" className="font-medium text-emerald-900">
                  {policy.policyNumber} · v{policy.version}
                </div>
                <div data-testid="policy-effective-range" className="text-emerald-800">
                  In effect {policy.effectiveFrom} → {policy.effectiveTo ?? "present"} (DOS {denial?.dateOfService})
                </div>
                {policy.sourceUrl ? (
                  <a data-testid="policy-source" href={policy.sourceUrl} target="_blank" rel="noreferrer" className="text-emerald-900 underline">
                    Source policy
                  </a>
                ) : null}
              </>
            ) : (
              <div data-testid="policy-missing" className="text-amber-800">
                No indexed policy version covers this date of service — cite manually until the catalog is backfilled.
              </div>
            )}
          </div>

          <ul data-testid="citation-list" className="mt-4 space-y-2">
            {citations.length === 0 ? (
              <li data-testid="citation-empty" className="text-sm text-slate-500">No citations assembled yet.</li>
            ) : (
              citations.map((c, i) => (
                <li key={`${c.code}-${i}`} data-testid={`citation-${c.code}`} className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
                  <div className="font-mono text-xs text-slate-500">{c.code}</div>
                  <p className="text-slate-800">{c.text}</p>
                </li>
              ))
            )}
          </ul>

          <button
            type="button"
            data-testid="append-revision-button"
            onClick={handleAppend}
            disabled={busy || !policy || !appendRevision}
            className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy ? "Appending revision…" : "Append draft revision"}
          </button>

          {error ? (
            <p data-testid="builder-error" className="mt-2 text-sm text-red-700">{error}</p>
          ) : null}

          <ol data-testid="revision-timeline" className="mt-4 space-y-2">
            {timeline.length === 0 ? (
              <li data-testid="revision-empty" className="text-sm text-slate-500">No revisions recorded for this denial.</li>
            ) : (
              timeline.map((r) => (
                <li key={r.id} data-testid={`revision-${r.id}`} className="rounded-md border border-slate-200 p-3 text-sm">
                  <div className="font-medium text-slate-900">{r.status} · {r.policyId}</div>
                  <div className="text-xs text-slate-500">{r.authorId} · {r.createdAt}</div>
                </li>
              ))
            )}
          </ol>
        </>
      )}
    </section>
  );
}
