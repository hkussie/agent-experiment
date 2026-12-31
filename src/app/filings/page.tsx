import Link from "next/link";
import type { Metadata } from "next";
import FilingApprovalQueue from "@/components/FilingApprovalQueue";
import { getFakeSession, listRunQueue } from "@/lib/filing-runs";

export const metadata: Metadata = {
  title: "Filing Runner — approval queue — CasePilot",
  description:
    "Queued portal submissions broken into discrete steps. Nothing executes until a human approves it, one step at a time.",
};

export default async function FilingsPage() {
  const runs = await listRunQueue();
  const session = await getFakeSession();

  const pendingSteps = runs.reduce(
    (total, entry) =>
      total + entry.steps.filter((step) => step.status === "pending_approval").length,
    0,
  );

  return (
    <main data-testid="filings-page" className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
            Filing Runner
          </p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">
            Portal submission approval queue
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Each queued submission is decomposed into single-purpose steps against an agency
            portal. You approve one step at a time; approving records an approval row and nothing
            else.
          </p>
        </div>
        <Link
          href="/cases"
          data-testid="filings-back-to-cases"
          className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Back to cases
        </Link>
      </div>

      <section
        data-testid="filings-approval-gate-notice"
        className="mt-6 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
      >
        <span className="font-semibold">Human in the loop by construction.</span> No step in this
        scaffold is ever executed: approvals are proposals recorded against the run manifest. Live
        execution requires a job queue, isolated headless-browser workers, a screenshot object
        store, a secrets vault for portal credentials, and real per-case auth — none of which ship
        in this build.
      </section>

      <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
          <dt className="text-xs uppercase tracking-wide text-slate-500">Queued runs</dt>
          <dd data-testid="filings-run-count" className="mt-1 text-xl font-semibold text-slate-900">
            {runs.length}
          </dd>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
          <dt className="text-xs uppercase tracking-wide text-slate-500">Steps awaiting review</dt>
          <dd data-testid="filings-pending-step-count" className="mt-1 text-xl font-semibold text-slate-900">
            {pendingSteps}
          </dd>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
          <dt className="text-xs uppercase tracking-wide text-slate-500">Approving as</dt>
          <dd data-testid="filings-session-actor" className="mt-1 text-sm font-medium text-slate-900">
            {session.name}
          </dd>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white px-4 py-3">
          <dt className="text-xs uppercase tracking-wide text-slate-500">Session role</dt>
          <dd data-testid="filings-session-role" className="mt-1 text-sm font-medium text-slate-900">
            {session.role}
          </dd>
        </div>
      </dl>

      <p className="mt-4 text-xs text-slate-500">
        Signed in via a fake session helper. Real auth with per-case authorization must replace it
        before this queue is exposed beyond a demo.
      </p>

      <div className="mt-8">
        {runs.length === 0 ? (
          <p
            data-testid="filings-empty-state"
            className="rounded-lg border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500"
          >
            No filing runs are queued. Runs appear here once a case is prepared for portal
            submission.
          </p>
        ) : (
          <FilingApprovalQueue runs={runs} session={session} />
        )}
      </div>
    </main>
  );
}
