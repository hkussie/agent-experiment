import Link from "next/link";
import { notFound } from "next/navigation";
import CopilotPanel from "@/components/CopilotPanel";
import ReadinessGate from "@/components/ReadinessGate";
import { CASES } from "@/lib/data";
import { evaluateReadiness } from "@/lib/readiness";
import { CASE_STATUS_LABELS } from "@/lib/types";

type PageProps = {
  params: Promise<{ id: string }>;
};

export function generateStaticParams() {
  return CASES.map((c) => ({ id: c.id }));
}

export default async function CaseDetailPage({ params }: PageProps) {
  const { id } = await params;
  const caseItem = CASES.find((c) => c.id === id);

  if (!caseItem) {
    notFound();
  }

  // Verdicts are owned by the deterministic evaluator in lib/readiness.ts.
  // The copilot may explain them later, but it never emits pass/fail itself.
  const readiness = evaluateReadiness(caseItem);

  return (
    <main data-testid="case-detail" className="mx-auto max-w-5xl px-6 py-10">
      <Link
        href="/cases"
        data-testid="back-to-cases"
        className="text-sm font-medium text-slate-500 transition-colors hover:text-slate-900"
      >
        ← All cases
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {caseItem.category.replace(/_/g, " ")}
          </p>
          <h1 data-testid="case-title" className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
            {caseItem.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Applicant: <span data-testid="case-applicant">{caseItem.applicant}</span> · Opened{" "}
            {caseItem.createdAt}
          </p>
        </div>
        <span
          data-testid="case-status"
          className="rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-white"
        >
          {CASE_STATUS_LABELS[caseItem.status]}
        </span>
      </header>

      <p data-testid="case-summary" className="mt-4 text-sm leading-6 text-slate-700">
        {caseItem.summary}
      </p>

      <section
        data-testid="case-checklist"
        aria-labelledby="checklist-heading"
        className="mt-8 rounded-xl border border-slate-200 bg-white p-5"
      >
        <h2 id="checklist-heading" className="text-sm font-semibold text-slate-900">
          Document checklist
        </h2>
        <ul className="mt-3 space-y-2">
          {caseItem.checklist.map((item, index) => (
            <li
              key={item.label}
              data-testid={`checklist-item-${index}`}
              className="flex items-center gap-2 text-sm"
            >
              <span
                aria-hidden="true"
                className={
                  item.done
                    ? "flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-xs text-emerald-700"
                    : "flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-xs text-slate-500"
                }
              >
                {item.done ? "✓" : "○"}
              </span>
              <span className={item.done ? "text-slate-500 line-through" : "text-slate-800"}>
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <ReadinessGate items={readiness} />

      <CopilotPanel caseId={caseItem.id} />
    </main>
  );
}
