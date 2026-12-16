"use client";

import { useState } from "react";

import type { AppealPacket, Citation, Denial, PolicyVersion } from "@/lib/appeals";
import { appendCitation, buildAppealPacket, getLedger, listDenials, listPolicyVersions } from "@/lib/appeals";

type Props = {
  caseId: string;
  caseTitle: string;
  applicant: string;
  category: string;
  outstandingLabels: string[];
};

const CONFIDENCE_TONES: Record<string, string> = {
  draft: "bg-amber-100 text-amber-900",
  review_recommended: "bg-rose-100 text-rose-900",
};

export default function AppealPacketBuilder({ caseId }: Props) {
  const policies: PolicyVersion[] = listPolicyVersions();
  const denial: Denial | undefined = listDenials(caseId)[0];

  const [packet, setPacket] = useState<AppealPacket | null>(null);
  const [ledger, setLedger] = useState<Citation[]>([]);
  const [policyId, setPolicyId] = useState(policies[0]?.id ?? "");
  const [page, setPage] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const policy = policies.find((p) => p.id === policyId) ?? policies[0];

  function handleBuild() {
    setBusy(true);
    setError(null);
    try {
      const built = buildAppealPacket(caseId);
      setPacket(built);
      setLedger(getLedger(built.id));
    } catch {
      setError("Packet assembly failed. Nothing was sent — retry or draft manually.");
    } finally {
      setBusy(false);
    }
  }

  function handleCite(segmentId: string, quote: string) {
    if (!packet || !policy) return;
    const citation = appendCitation(packet.id, {
      policyVersionId: policy.id,
      page: Number.parseInt(page, 10) || 1,
      quote,
      confidence: "review_recommended",
    });
    setPacket({
      ...packet,
      segments: packet.segments.map((segment) =>
        segment.id === segmentId ? { ...segment, citationId: citation.id } : segment,
      ),
    });
    setLedger(getLedger(packet.id));
  }

  return (
    <section data-testid="appeal-builder" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Appeal packet builder</h2>
          <p data-testid="denial-summary" className="mt-1 text-sm text-slate-600">
            {denial
              ? `${denial.payer} · denial code ${denial.denialCode}`
              : "No denial on file for this case."}
          </p>
        </div>
        <span data-testid="manual-send-note" className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
          Manual send only — nothing is auto-submitted
        </span>
      </header>

      <div className="mt-4 flex flex-wrap items-end gap-3">
        <label className="text-xs font-medium text-slate-600">
          Policy version
          <select
            data-testid="policy-select"
            value={policyId}
            onChange={(e) => setPolicyId(e.target.value)}
            className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900"
          >
            {policies.map((p) => (
              <option key={p.id} value={p.id}>
                {p.payer} · {p.policyNo} · v{p.version}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-slate-600">
          Page
          <input
            data-testid="citation-page-input"
            type="number"
            min={1}
            value={page}
            onChange={(e) => setPage(e.target.value)}
            className="mt-1 block w-20 rounded-md border border-slate-300 px-2 py-1.5 text-sm"
          />
        </label>
        <button
          type="button"
          data-testid="generate-packet-button"
          onClick={handleBuild}
          disabled={busy}
          className="rounded-md bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {busy ? "Assembling…" : "Assemble packet"}
        </button>
      </div>

      {error ? (
        <p data-testid="appeal-error" className="mt-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      {packet ? (
        <div data-testid="packet-output" className="mt-5">
          <p data-testid="packet-status" className="text-xs uppercase tracking-wide text-slate-500">
            {packet.status} · {packet.segments.length} segment(s)
          </p>
          <ol className="mt-2 space-y-2">
            {packet.segments.map((segment) => {
              const cited = segment.citationId
                ? ledger.some((c) => c.id === segment.citationId)
                : false;
              return (
                <li
                  key={segment.id}
                  data-testid={`packet-segment-${segment.id}`}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <p className="text-sm text-slate-800">{segment.text}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      data-testid={`segment-confidence-${segment.id}`}
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${CONFIDENCE_TONES[segment.confidence] ?? CONFIDENCE_TONES.draft}`}
                    >
                      {segment.confidence} confidence
                    </span>
                    <button
                      type="button"
                      data-testid={`cite-segment-button-${segment.id}`}
                      onClick={() => handleCite(segment.id, segment.text.slice(0, 160))}
                      disabled={!policy || cited}
                      className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 disabled:opacity-50"
                    >
                      {cited ? "Cited" : "Cite to policy"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}

      <div data-testid="citation-ledger" className="mt-5 border-t border-slate-200 pt-4">
        <h3 className="text-sm font-semibold text-slate-900">Citation ledger</h3>
        {ledger.length === 0 ? (
          <p data-testid="ledger-empty" className="mt-1 text-sm text-slate-500">
            No citations recorded yet.
          </p>
        ) : (
          <ul className="mt-2 space-y-1">
            {ledger.map((citation) => (
              <li key={citation.id} data-testid={`citation-row-${citation.id}`} className="text-xs text-slate-700">
                p.{citation.page} · {citation.confidence} · {citation.quote}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
