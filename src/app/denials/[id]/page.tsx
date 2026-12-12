import Link from "next/link";
import { notFound } from "next/navigation";
import AppealWorkbench from "@/components/AppealWorkbench";
import { CASES } from "@/lib/data";
import { getDenial, listDenials, scorePolicies } from "@/lib/denials";
import { getSession } from "@/lib/session";

export function generateStaticParams() {
  return listDenials().map((denial) => ({ id: denial.id }));
}

function money(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Auth is out of scope for the scaffold; read whatever identity the session carries, if any. */
function actorFromSession(session: unknown): string | null {
  if (!session) return null;
  const s = session as {
    user?: { email?: string; id?: string };
    email?: string;
    userId?: string;
  };
  return s.user?.email ?? s.user?.id ?? s.email ?? s.userId ?? null;
}

export default async function DenialDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const denial = getDenial(id);
  if (!denial) notFound();

  const linkedCase = CASES.find((c) => c.id === denial.caseId) ?? null;
  const policies = scorePolicies(denial.carcCode, denial.payerId).map((m) => m.policy);
  const session = await getSession();
  const actorId = actorFromSession(session);

  return (
    <main data-testid="denial-detail" className="mx-auto max-w-5xl px-6 py-10">
      <Link
        href="/cases"
        data-testid="denial-back-link"
        className="text-sm font-medium text-slate-500 hover:text-slate-900"
      >
        ← Back to cases
      </Link>

      <header className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Denial {denial.id} · received {denial.receivedAt}
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">
          {denial.payerId}
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span
            data-testid="denial-code-badge"
            className="rounded-full bg-rose-50 px-3 py-1 text-sm font-semibold text-rose-700 ring-1 ring-rose-200"
          >
            CARC {denial.carcCode}
          </span>
          <span
            data-testid="denial-rarc-badge"
            className="rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-700 ring-1 ring-amber-200"
          >
            RARC {denial.rarcCode}
          </span>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-slate-500">Billed</dt>
            <dd className="font-medium text-slate-900">{money(denial.billedCents)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Denied</dt>
            <dd className="font-medium text-slate-900">{money(denial.deniedCents)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Linked case</dt>
            <dd className="font-medium text-slate-900">
              {linkedCase ? (
                <Link
                  href={`/cases/${linkedCase.id}`}
                  data-testid="denial-linked-case"
                  className="text-sky-700 underline-offset-2 hover:underline"
                >
                  {linkedCase.applicant}
                </Link>
              ) : (
                <span data-testid="denial-linked-case">Unlinked denial</span>
              )}
            </dd>
          </div>
        </dl>
      </header>

      <div className="mt-6">
        <AppealWorkbench
          denial={denial}
          policies={policies}
          actorId={actorId}
          caseHref={linkedCase ? `/cases/${linkedCase.id}` : "/cases"}
          caseTitle={linkedCase ? linkedCase.applicant : "Unlinked denial"}
        />
      </div>
    </main>
  );
}
