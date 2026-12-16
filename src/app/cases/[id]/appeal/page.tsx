import Link from "next/link";
import { notFound } from "next/navigation";
import AppealPacketBuilder from "@/components/AppealPacketBuilder";
import { CASES } from "@/lib/data";
import { CASE_STATUS_LABELS } from "@/lib/types";

export function generateStaticParams() {
  return CASES.map((c) => ({ id: c.id }));
}

export const dynamicParams = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function AppealPacketPage({ params }: PageProps) {
  const { id } = await params;
  const caseItem = CASES.find((c) => c.id === id);
  if (!caseItem) notFound();

  const outstanding = caseItem.checklist.filter((i) => !i.done).length;

  return (
    <main data-testid="appeal-page" className="mx-auto max-w-5xl px-6 py-10">
      <nav className="mb-6 flex items-center gap-3 text-sm text-slate-500">
        <Link
          href={`/cases/${caseItem.id}`}
          data-testid="appeal-back-to-case"
          className="rounded-md border border-slate-200 px-3 py-1 font-medium text-slate-700 hover:bg-slate-50"
        >
          ← Back to case
        </Link>
        <span aria-hidden="true">/</span>
        <span>Appeal packet</span>
      </nav>

      <header className="mb-8 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
          Denial appeal packet builder
        </p>
        <h1
          data-testid="appeal-case-title"
          className="mt-2 text-2xl font-semibold tracking-tight text-slate-900"
        >
          {caseItem.title}
        </h1>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-slate-500">Applicant</dt>
            <dd data-testid="appeal-case-applicant" className="font-medium text-slate-900">
              {caseItem.applicant}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Category</dt>
            <dd data-testid="appeal-case-category" className="font-medium text-slate-900">
              {caseItem.category.replace(/_/g, " ")}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Status</dt>
            <dd data-testid="appeal-case-status" className="font-medium text-slate-900">
              {CASE_STATUS_LABELS[caseItem.status]}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Outstanding items</dt>
            <dd data-testid="appeal-case-outstanding" className="font-medium text-slate-900">
              {outstanding}
            </dd>
          </div>
        </dl>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-600">{caseItem.summary}</p>
      </header>

      <p
        data-testid="appeal-manual-send-notice"
        className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
      >
        Every citation is a proposal, not a submission. Packets are sent manually by a human
        reviewer — nothing leaves CasePilot automatically.
      </p>

      <AppealPacketBuilder
        caseId={caseItem.id}
        caseTitle={caseItem.title}
        applicant={caseItem.applicant}
        category={caseItem.category}
        outstandingLabels={caseItem.checklist.filter((i) => !i.done).map((i) => i.label)}
      />
    </main>
  );
}
