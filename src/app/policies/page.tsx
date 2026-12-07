"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";

type PolicyVersion = {
  id: string;
  payerId: string;
  docTitle: string;
  effectiveDate: string;
  supersedesId: string | null;
  ingestedAt: string;
};

type PolicyDiff = {
  id: string;
  fromVersionId: string;
  toVersionId: string;
  changeType: string;
  cptCode?: string | null;
  field: string;
  oldValue: string;
  newValue: string;
  confidence: number;
};

type ImpactRow = { diffId: string; caseId: string; status?: string };
type TriageStatus = "open" | "amended" | "dismissed";
type Feed = { versions?: PolicyVersion[]; diffs?: PolicyDiff[]; impacts?: ImpactRow[] };
type IngestForm = {
  payerId: string;
  docTitle: string;
  effectiveDate: string;
  supersedesId: string;
  text: string;
};

const ENDPOINT = "/api/policies/ingest";
const EMPTY_FORM: IngestForm = {
  payerId: "",
  docTitle: "",
  effectiveDate: "",
  supersedesId: "",
  text: "",
};

export default function PolicyDriftPage() {
  const [feed, setFeed] = useState<Feed>({});
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [proposal, setProposal] = useState<PolicyDiff | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  // Triage is proposal-only; nothing is written from here. Future home is the
  // case_policy_impact(case_id, diff_id, status) join table behind lib/policy.ts.
  const [triage, setTriage] = useState<Record<string, TriageStatus>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(ENDPOINT, { cache: "no-store" });
      if (!res.ok) throw new Error(`read ${res.status}`);
      setFeed((await res.json()) as Feed);
      setNotice(null);
    } catch {
      setNotice("Policy feed unavailable — ingest a payer bulletin to populate the radar.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const versions = feed.versions ?? [];
  const diffs = feed.diffs ?? [];
  const impacts = feed.impacts ?? [];
  const defaultBaseline = versions[versions.length - 1]?.id ?? "";
  const baselineId = form.supersedesId || defaultBaseline;
  const baseline = versions.find((version) => version.id === baselineId);

  const ingest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("Comparing document against the current version…");
    const supersedesId = baselineId;
    const payerId = form.payerId || baseline?.payerId || "";
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, payerId, supersedesId }),
      });
      if (!res.ok) throw new Error(`ingest ${res.status}`);
      const data = (await res.json()) as { diff?: PolicyDiff | null; diffs?: PolicyDiff[] };
      setProposal(data.diff ?? data.diffs?.[0] ?? null);
      setNotice("Proposed diff ready — a human must review before any case is amended.");
    } catch {
      setNotice("Ingest failed. Long PDFs belong in a queue; paste bulletin text under the size cap.");
    }
  };

  const caseIdsFor = (diffId: string) =>
    impacts.filter((impact) => impact.diffId === diffId).map((impact) => impact.caseId);
  const mark = (diffId: string, status: TriageStatus) => setTriage((prev) => ({ ...prev, [diffId]: status }));

  return (
    <main data-testid="policies-page" className="mx-auto max-w-5xl space-y-8 p-6">
      <header className="space-y-1">
        <h1 data-testid="policies-title" className="text-2xl font-semibold">Policy Drift Radar</h1>
        <p className="text-sm text-slate-600">
          Diff payer rule updates against open cases. Every change is a proposal for a specialist to triage —
          nothing is filed automatically.
        </p>
        <p data-testid="policy-version-count" className="text-xs text-slate-500">
          {versions.length} payer document version(s) tracked
        </p>
      </header>

      <form data-testid="ingest-form" onSubmit={ingest} className="space-y-3 rounded-lg border border-slate-200 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <input data-testid="ingest-payer" required value={form.payerId} placeholder="Payer ID"
            onChange={(e) => setForm({ ...form, payerId: e.target.value })}
            className="rounded border border-slate-300 px-3 py-2 text-sm" />
          <input data-testid="ingest-title" required value={form.docTitle} placeholder="Document title"
            onChange={(e) => setForm({ ...form, docTitle: e.target.value })}
            className="rounded border border-slate-300 px-3 py-2 text-sm" />
          <input data-testid="ingest-effective" required type="date" value={form.effectiveDate}
            onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
            className="rounded border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <select data-testid="ingest-supersedes" required value={baselineId}
          onChange={(e) => setForm({ ...form, supersedesId: e.target.value })}
          className="w-full rounded border border-slate-300 px-3 py-2 text-sm">
          <option value="" disabled>Select the version this document supersedes</option>
          {versions.map((version) => (
            <option key={version.id} value={version.id}>
              {version.docTitle} ({version.effectiveDate})
            </option>
          ))}
        </select>
        <textarea data-testid="ingest-text" required rows={4} value={form.text}
          placeholder="Paste the new fee schedule or policy bulletin text"
          onChange={(e) => setForm({ ...form, text: e.target.value })}
          className="w-full rounded border border-slate-300 px-3 py-2 text-sm" />
        <button data-testid="ingest-submit" type="submit"
          className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white">Compare with current version</button>
      </form>

      {notice && <p data-testid="policy-notice" className="text-sm text-slate-700">{notice}</p>}

      {proposal && (
        <section data-testid="proposed-diff" className="rounded-lg border border-amber-300 bg-amber-50 p-4">
          <h2 className="text-sm font-semibold">Proposed diff — not applied</h2>
          <p data-testid="proposed-diff-summary" className="text-sm text-slate-700">
            {proposal.field}
            {proposal.cptCode ? ` (CPT ${proposal.cptCode})` : ""}: {proposal.oldValue} → {proposal.newValue}
          </p>
          <button data-testid="proposal-dismiss" type="button" onClick={() => setProposal(null)}
            className="mt-2 rounded border border-slate-300 bg-white px-3 py-1 text-xs">Discard proposal</button>
        </section>
      )}

      <section data-testid="diff-table" className="space-y-3">
        <h2 className="text-lg font-medium">Rule changes</h2>
        {loading && <p data-testid="diff-loading" className="text-sm text-slate-500">Loading policy feed…</p>}
        {!loading && diffs.length === 0 && (
          <p data-testid="diff-empty" className="text-sm text-slate-500">No diffs yet.</p>
        )}
        <ul className="space-y-3">
          {diffs.map((diff) => {
            const status = triage[diff.id] ?? "open";
            const caseIds = caseIdsFor(diff.id);
            return (
              <li key={diff.id} data-testid={`diff-row-${diff.id}`}
                className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-slate-200 p-4">
                <div className="space-y-1">
                  <p data-testid={`diff-change-${diff.id}`} className="text-sm font-medium">
                    {diff.changeType.replace(/_/g, " ")} · {diff.field}
                    {diff.cptCode ? ` (CPT ${diff.cptCode})` : ""}
                  </p>
                  <p data-testid={`diff-values-${diff.id}`} className="text-sm text-slate-600">
                    {diff.oldValue} → {diff.newValue}
                  </p>
                  <p data-testid={`diff-cases-${diff.id}`} className="text-xs text-slate-500">
                    {caseIds.length} open case(s): {caseIds.join(", ") || "none"}
                  </p>
                  <p data-testid={`diff-confidence-${diff.id}`} className="text-xs text-slate-500">
                    confidence {Math.round(diff.confidence * 100)}%
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button data-testid={`amend-${diff.id}`} type="button" onClick={() => mark(diff.id, "amended")}
                    className="rounded border border-slate-300 px-3 py-1 text-xs">Amend case</button>
                  <button data-testid={`dismiss-${diff.id}`} type="button" onClick={() => mark(diff.id, "dismissed")}
                    className="rounded border border-slate-300 px-3 py-1 text-xs">Dismiss</button>
                  <span data-testid={`triage-status-${diff.id}`} className="text-xs font-medium text-slate-700">
                    {status}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
