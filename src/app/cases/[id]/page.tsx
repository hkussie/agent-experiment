import Link from "next/link";
import { notFound } from "next/navigation";
import { CASES } from "@/lib/data";
import { CASE_STATUS_LABELS } from "@/lib/types";
import CopilotPanel from "@/components/CopilotPanel";
import FilingReadinessPanel from "@/components/FilingReadinessPanel";

export function generateStaticParams() {
  return CASES.map((c) => ({ id: c.id }));
}

export default async function CaseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const caseItem = CASES.find((c) => c.id === id);

  if (!caseItem) {
    notFound();
  }

  const doneCount = caseItem.checklist.filter((i) => i.done).length;
  const totalCount = caseItem.checklist.length;

  return (
    <main data-testid="case-detail" className="mx-auto max-w-6xl px-6 py-10">
      <Link
        href="/cases"
        data-testid="back-to-cases"
        className="text-sm text-slate-500 transition-colors hover:text-slate-900"
      >
        &larr; All cases
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{caseItem.title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {caseItem.applicant} &middot; Opened {caseItem.createdAt}
          </p>
        </div>
        <span
          data-testid="case-status"
          className="rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-white"
        >
          {CASE_STATUS_LABELS[caseItem.status]}
        </span>
      </header>

      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-600">
        {caseItem.summary}
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Checklist ({doneCount}/{totalCount})
          </h2>
          <ul data-testid="case-checklist" className="mt-3 space-y-2">
            {caseItem.checklist.map((item, index) => (
              <li
                key={`${index}-${item.label}`}
                data-testid={`checklist-item-${index}`}
                className="flex items-center gap-2 text-sm"
              >
                <span
                  aria-hidden="true"
                  className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${
                    item.done
                      ? "bg-emerald-500 text-white"
                      : "border border-slate-300 text-slate-400"
                  }`}
                >
                  {item.done ? "✓" : ""}
                </span>
                <span className={item.done ? "text-slate-900" : "text-slate-500"}>
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <FilingReadinessPanel caseItem={caseItem} />
      </div>

      <div className="mt-8">
        <CopilotPanel caseId={caseItem.id} />
      </div>
    </main>
  );
}
