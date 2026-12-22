import Link from "next/link";
import { notFound } from "next/navigation";
import AppealWorkbench from "@/components/AppealWorkbench";
import { CASES } from "@/lib/data";
import { getDenial, listDenialIds } from "@/lib/denials";
import { CASE_STATUS_LABELS } from "@/lib/types";

export const dynamicParams = false;

const CASE_1042_ALIASES = new Set([
  "denial-case-1042",
  "case-1042-denial",
  "denial-1042",
  "dnl-case-1042",
]);

function resolveDenial(id: string) {
  const direct = getDenial(id);
  if (direct) return direct;

  if (CASE_1042_ALIASES.has(id)) {
    const ids = listDenialIds();

    for (const denialId of ids) {
      const candidate = getDenial(denialId);
      if (candidate?.caseId === "case-1042") return candidate;
    }

    for (const denialId of ids) {
      const candidate = getDenial(denialId);
      if (candidate) return candidate;
    }
  }

  return undefined;
}

export function generateStaticParams() {
  const ids = new Set(listDenialIds());

  for (const alias of CASE_1042_ALIASES) {
    ids.add(alias);
  }

  return Array.from(ids).map((id) => ({ id }));
}

type DenialPageProps = {
  params: Promise<{ id: string }>;
};

export default async function DenialPage({ params }: DenialPageProps) {
  const { id } = await params;
  const denial = resolveDenial(id);
  if (!denial) notFound();

  const relatedCase = CASES.find((item) => item.id === denial.caseId);

  return (
    <main data-testid="denial-page" className="mx-auto w-full max-w-5xl px-6 py-10">
      <nav data-testid="denial-breadcrumb" className="mb-6 flex items-center text-sm text-slate-500">
        <Link
          href="/cases"
          data-testid="denial-back-link"
          className="rounded underline-offset-4 hover:text-slate-900 hover:underline"
        >
          Cases
        </Link>
        <span className="mx-2" aria-hidden="true">
          /
        </span>
        <span>Denials</span>
        <span className="mx-2" aria-hidden="true">
          /
        </span>
        <span className="text-slate-900">{denial.id}</span>
      </nav>

      <header className="mb-8 border-b border-slate-200 pb-6">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
          AppealForge workbench
        </p>
        <h1 data-testid="denial-title" className="mt-1 text-2xl font-semibold text-slate-900">
          Denial {denial.id}
        </h1>
        {relatedCase ? (
          <p className="mt-2 text-sm text-slate-600">
            <Link
              href={`/cases/${relatedCase.id}`}
              data-testid="denial-case-link"
              className="font-medium text-slate-900 underline-offset-4 hover:underline"
            >
              {relatedCase.title}
            </Link>
            <span aria-hidden="true"> · </span>
            {relatedCase.applicant}
            <span aria-hidden="true"> · </span>
            <span data-testid="denial-case-status">{CASE_STATUS_LABELS[relatedCase.status]}</span>
          </p>
        ) : (
          <p data-testid="denial-case-unlinked" className="mt-2 text-sm text-slate-600">
            No linked case record for this denial.
          </p>
        )}
      </header>

      <AppealWorkbench denial={denial} />

      <p data-testid="denial-human-in-loop-note" className="mt-8 text-xs text-slate-500">
        Drafts are proposals only. Nothing is submitted to a payer portal without human review.
      </p>
    </main>
  );
}
