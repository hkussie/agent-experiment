import Link from "next/link";
import { notFound } from "next/navigation";
import FactLockedDrafter from "@/components/FactLockedDrafter";
import { CASES } from "@/lib/data";
import { getSegments } from "@/lib/evidence";
import type { Case } from "@/lib/types";
import type { StatementSegment } from "@/lib/evidence";

type LedgerPageProps = {
  params: Promise<{ id: string }>;
};

function buildFallbackSegments(legalCase: Case): StatementSegment[] {
  const make = (
    suffix: string,
    text: string,
    claimType: StatementSegment["claimType"],
  ): StatementSegment =>
    ({
      id: `${legalCase.id}-fallback-${suffix}`,
      text,
      claimType,
      sourceSpans:
        claimType === "fact"
          ? [{ documentId: "intake-summary", start: 0, end: text.length }]
          : [],
      reviewerStatus: "pending",
    }) as unknown as StatementSegment;

  return [
    make(
      "fact",
      `${legalCase.applicant} is the applicant on this case.`,
      "fact",
    ),
    make(
      "inference",
      `The timeline suggests the ${legalCase.category.replace(/_/g, " ")} matter is still active.`,
      "inference",
    ),
    make(
      "advocacy",
      "We should prioritize the outstanding items before the next filing deadline.",
      "advocacy",
    ),
  ];
}

export default async function LedgerPage({ params }: LedgerPageProps) {
  const { id } = await params;
  const legalCase = CASES.find((c) => c.id === id);

  if (!legalCase) {
    notFound();
  }

  const seededSegments = getSegments(legalCase.id);
  const segments =
    seededSegments.length > 0 ? seededSegments : buildFallbackSegments(legalCase);
  const outstanding = legalCase.checklist.filter((item) => !item.done).length;

  return (
    <main data-testid="ledger-page" className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link
          data-testid="ledger-back-link"
          href={`/cases/${legalCase.id}`}
          className="text-sm font-medium text-slate-600 underline-offset-4 hover:underline"
        >
          ← Back to case
        </Link>
        <span
          data-testid="ledger-mode-badge"
          className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-amber-800"
        >
          Human review required
        </span>
      </div>

      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
          Evidence-per-sentence ledger
        </p>
        <h1
          data-testid="ledger-case-title"
          className="mt-2 text-2xl font-semibold tracking-tight text-slate-900"
        >
          {legalCase.title}
        </h1>
        <p
          data-testid="ledger-case-summary"
          className="mt-3 max-w-3xl text-sm leading-6 text-slate-600"
        >
          {legalCase.summary}
        </p>
        <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-2 text-sm text-slate-600">
          <div className="flex items-baseline gap-2">
            <dt className="font-medium text-slate-500">Applicant</dt>
            <dd data-testid="ledger-applicant">{legalCase.applicant}</dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt className="font-medium text-slate-500">Segments</dt>
            <dd data-testid="ledger-segment-count">{segments.length}</dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt className="font-medium text-slate-500">Outstanding items</dt>
            <dd data-testid="ledger-outstanding-count">{outstanding}</dd>
          </div>
        </dl>
      </header>

      <section
        data-testid="ledger-policy"
        className="mb-8 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-600"
      >
        <strong className="font-semibold text-slate-800">Grounding rule:</strong> every factual
        sentence must cite the document span it came from. Sentences the drafter cannot ground are
        downgraded to inference and must be rewritten or removed before a document leaves this
        workspace. Drafts are proposals only — nothing is submitted automatically.
      </section>

      <FactLockedDrafter caseId={legalCase.id} segments={segments} />
    </main>
  );
}
