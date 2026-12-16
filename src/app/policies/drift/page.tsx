import Link from "next/link";
import { CASES } from "@/lib/data";
import {
  PAYER_POLICIES,
  POLICY_CHANGES,
  getRiskFlags,
  requireSession,
} from "@/lib/policies";

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 } as const;

export default function PolicyDriftPage() {
  const session = requireSession();

  const casesById = new Map(CASES.map((c) => [c.id, c]));
  const policiesById = new Map(PAYER_POLICIES.map((p) => [p.id, p]));
  const changesById = new Map(POLICY_CHANGES.map((ch) => [ch.id, ch]));

  const openFlags = getRiskFlags({ status: "open" }).sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity],
  );
  const highCount = openFlags.filter((f) => f.severity === "high").length;
  const recentChanges = [...POLICY_CHANGES].sort((a, b) =>
    a.detectedAt < b.detectedAt ? 1 : -1,
  );

  return (
    <main data-testid="policy-drift-page" className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8">
        <p className="text-xs uppercase tracking-wide text-slate-500">
          Policy Drift Radar
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">
          At-risk claims from payer rule changes
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Matches run server-side against each payer bulletin diff. Nothing is filed
          or sent automatically — every flag is a proposal for a human reviewer.
        </p>
        <p data-testid="drift-reviewer" className="mt-2 text-xs text-slate-500">
          Signed in as {session.name} ({session.role}) — stub session, real auth pending.
        </p>
      </header>

      <section
        data-testid="drift-summary"
        className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs uppercase text-slate-500">Open flags</p>
          <p data-testid="stat-open-flags" className="text-2xl font-semibold">
            {openFlags.length}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs uppercase text-slate-500">High severity</p>
          <p data-testid="stat-high-severity" className="text-2xl font-semibold text-red-600">
            {highCount}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs uppercase text-slate-500">Policy changes (90d)</p>
          <p data-testid="stat-policy-changes" className="text-2xl font-semibold">
            {recentChanges.length}
          </p>
        </div>
      </section>

      <section aria-labelledby="queue-heading">
        <h2 id="queue-heading" className="mb-3 text-lg font-medium text-slate-900">
          Triage queue
        </h2>

        <ul data-testid="flag-list" className="space-y-4">
          {openFlags.map((flag) => {
            const kase = casesById.get(flag.caseId);
            const change = changesById.get(flag.policyChangeId);
            const policy = change ? policiesById.get(change.policyId) : undefined;
            return (
              <li
                key={flag.id}
                data-testid={`flag-${flag.id}`}
                className="rounded-lg border border-slate-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    data-testid={`flag-severity-${flag.id}`}
                    className={
                      "rounded px-2 py-0.5 text-xs font-semibold uppercase " +
                      (flag.severity === "high"
                        ? "bg-red-100 text-red-700"
                        : flag.severity === "medium"
                          ? "bg-amber-100 text-amber-700"
                          : "bg-slate-100 text-slate-600")
                    }
                  >
                    {flag.severity}
                  </span>
                  <span data-testid={`flag-status-${flag.id}`} className="text-xs text-slate-500">
                    status: {flag.status}
                  </span>
                  {policy ? (
                    <span className="text-xs text-slate-500">
                      {policy.payerId} · {policy.docType} v{policy.version}
                    </span>
                  ) : null}
                </div>

                <p className="mt-2 text-sm text-slate-800">{flag.rationale}</p>

                {change ? (
                  <p data-testid={`change-${change.id}`} className="mt-2 text-xs text-slate-600">
                    Rule edit at <code>{change.fieldPath}</code>:{" "}
                    <span className="line-through">{change.oldValue}</span> →{" "}
                    <strong>{change.newValue}</strong> · detected {change.detectedAt.slice(0, 10)} ·
                    confidence {Math.round(change.confidence * 100)}%
                  </p>
                ) : null}

                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-slate-700">
                    {kase ? kase.title : flag.caseId}
                  </span>
                  <Link
                    data-testid={`flag-case-link-${flag.id}`}
                    href={`/cases/${flag.caseId}`}
                    className="rounded border border-slate-300 px-3 py-1 text-slate-800 hover:bg-slate-50"
                  >
                    Review claim
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>

        {openFlags.length === 0 ? (
          <p data-testid="drift-empty" className="rounded border border-dashed border-slate-300 p-6 text-sm text-slate-600">
            No open risk flags. New payer bulletins will appear here after ingestion runs.
          </p>
        ) : null}
      </section>
    </main>
  );
}
