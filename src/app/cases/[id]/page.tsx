import Link from "next/link";
import { notFound } from "next/navigation";
import CopilotPanel from "@/components/CopilotPanel";
import PlaybookPanel from "@/components/PlaybookPanel";
import { CASES } from "@/lib/data";
import {
  CASE_PLAYBOOK_ASSIGNMENTS,
  DENIAL_CODES,
  PAYERS,
  getPlaybook,
} from "@/lib/playbooks";
import { CASE_STATUS_LABELS } from "@/lib/types";

export function generateStaticParams() {
  return CASES.map((c) => ({ id: c.id }));
}

type CaseDetailPageProps = {
  // Next.js 15 App Router: dynamic route params are a Promise.
  params: Promise<{ id: string }>;
};

export default async function CaseDetailPage({ params }: CaseDetailPageProps) {
  const { id } = await params;
  const c = CASES.find((item) => item.id === id);

  if (!c) {
    notFound();
  }

  const outstanding = c.checklist.filter((item) => !item.done);
  const completed = c.checklist.length - outstanding.length;

  const assignment = CASE_PLAYBOOK_ASSIGNMENTS.find((item) => item.caseId === c.id);
  const payer = assignment
    ? PAYERS.find((item) => item.id === assignment.payerId)
    : undefined;
  const denial = assignment
    ? DENIAL_CODES.find(
        (item) =>
          item.payerId === assignment.payerId && item.code === assignment.denialCode,
      )
    : undefined;
  const asOfDate =
    assignment?.appealDeadline ?? new Date().toISOString().slice(0, 10);
  const playbook = assignment
    ? getPlaybook(assignment.payerId, assignment.denialCode, asOfDate)
    : null;

  return (
    <main data-testid="case-detail" className="mx-auto max-w-5xl px-6 py-10">
      <Link
        href="/cases"
        data-testid="back-to-cases"
        className="text-sm text-neutral-500 hover:text-neutral-900"
      >
        ← All cases
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-6">
        <div>
          <p
            data-testid="case-category"
            className="text-xs font-semibold uppercase tracking-wide text-neutral-500"
          >
            {c.category.replace(/_/g, " ")}
          </p>
          <h1 data-testid="case-title" className="mt-1 text-2xl font-semibold text-neutral-900">
            {c.title}
          </h1>
          <p data-testid="case-applicant" className="mt-1 text-sm text-neutral-600">
            {c.applicant}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span
            data-testid="case-status"
            className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-700"
          >
            {CASE_STATUS_LABELS[c.status]}
          </span>
          <span data-testid="case-created-at" className="text-xs text-neutral-500">
            Opened {c.createdAt}
          </span>
        </div>
      </header>

      <section className="mt-6">
        <h2 className="text-sm font-semibold text-neutral-900">Case summary</h2>
        <p data-testid="case-summary" className="mt-2 text-sm leading-6 text-neutral-700">
          {c.summary}
        </p>
      </section>

      <section
        data-testid="case-checklist"
        className="mt-8 rounded-xl border border-neutral-200 bg-white p-5 shadow-sm"
      >
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold text-neutral-900">Evidence checklist</h2>
          <span data-testid="checklist-progress" className="text-xs text-neutral-500">
            {completed} of {c.checklist.length} complete · {outstanding.length} outstanding
          </span>
        </div>
        <ul className="mt-4 space-y-2">
          {c.checklist.map((item, index) => (
            <li
              key={item.label}
              data-testid={`checklist-item-${index}`}
              className="flex items-center gap-3 text-sm"
            >
              <span
                aria-hidden="true"
                className={
                  item.done
                    ? "flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[11px] text-white"
                    : "flex h-5 w-5 items-center justify-center rounded-full border border-neutral-300 text-[11px] text-neutral-400"
                }
              >
                {item.done ? "✓" : "•"}
              </span>
              <span className={item.done ? "text-neutral-500 line-through" : "text-neutral-800"}>
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <PlaybookPanel
          playbook={playbook}
          payerName={payer?.name}
          denialCode={assignment?.denialCode}
          denialLabel={denial?.label}
          appealDeadline={assignment?.appealDeadline}
          asOfDate={asOfDate}
          matchedBy={assignment ? "payer_denial_code" : undefined}
        />
        <CopilotPanel caseId={c.id} />
      </div>
    </main>
  );
}
