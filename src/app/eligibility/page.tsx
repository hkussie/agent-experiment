import Link from "next/link";
import { CASES } from "@/lib/data";
import { CASE_STATUS_LABELS, type Case } from "@/lib/types";
import RescreenPanel from "@/components/RescreenPanel";

const OPEN_STATUSES: Case["status"][] = ["intake", "gathering_docs", "in_review"];

export const metadata = {
  title: "Rule-Release Re-Screen — CasePilot",
  description:
    "Re-evaluate open benefits cases against a newly released program rule set and review the proposal diff.",
};

type EligibilityPageProps = {
  searchParams: Promise<{ case?: string | string[] }>;
};

export default async function EligibilityPage({ searchParams }: EligibilityPageProps) {
  const params = await searchParams;
  const requested = Array.isArray(params.case) ? params.case[0] : params.case;

  const openBenefitsCases = CASES.filter(
    (c) => c.category === "benefits" && OPEN_STATUSES.includes(c.status),
  );
  const selected =
    openBenefitsCases.find((c) => c.id === requested) ?? openBenefitsCases[0];

  return (
    <main data-testid="eligibility-page" className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
          Deterministic core · LLM periphery
        </p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Rule-Release Re-Screen</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
          When a state program re-releases its eligibility manual, every open case has to be
          re-evaluated. The evaluator is pure and side-effect free — no network calls, no model in
          the decision path. The model only drafts a memo explaining what changed, and that memo is
          a proposal for a caseworker to review. Nothing is filed automatically.
        </p>
      </header>

      <div className="grid gap-6 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
        <section
          aria-labelledby="caseload-heading"
          className="h-fit rounded-xl border border-slate-200 bg-white p-4"
        >
          <h2 id="caseload-heading" className="text-sm font-semibold text-slate-900">
            Open benefits caseload
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {openBenefitsCases.length} case{openBenefitsCases.length === 1 ? "" : "s"} eligible for
            re-screen
          </p>
          <ul data-testid="rescreen-caseload" className="mt-3 space-y-1">
            {openBenefitsCases.map((c) => {
              const isActive = selected?.id === c.id;
              return (
                <li key={c.id}>
                  <Link
                    href={`/eligibility?case=${c.id}`}
                    data-testid={`rescreen-case-${c.id}`}
                    aria-current={isActive ? "true" : undefined}
                    className={[
                      "block rounded-lg border px-3 py-2 transition-colors",
                      isActive
                        ? "border-slate-900 bg-slate-50"
                        : "border-transparent hover:border-slate-200 hover:bg-slate-50",
                    ].join(" ")}
                  >
                    <span className="block truncate text-sm font-medium text-slate-900">
                      {c.applicant}
                    </span>
                    <span className="block truncate text-xs text-slate-500">
                      {CASE_STATUS_LABELS[c.status]} · {c.id}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500">
            Caseload-wide batch re-screens run from a scheduler, not this page. Here you re-screen
            one case at a time.
          </p>
        </section>

        <section aria-labelledby="rescreen-heading" className="min-w-0">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="rescreen-heading" className="text-sm font-semibold text-slate-900">
              {selected ? selected.title : "No open benefits cases"}
            </h2>
            {selected ? (
              <Link
                href={`/cases/${selected.id}`}
                data-testid="eligibility-open-case"
                className="text-xs font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900"
              >
                Open case file
              </Link>
            ) : null}
          </div>

          {selected ? (
            <RescreenPanel caseId={selected.id} caseTitle={selected.title} />
          ) : (
            <p
              data-testid="rescreen-empty"
              className="rounded-xl border border-dashed border-slate-300 p-6 text-sm text-slate-500"
            >
              No open benefits cases are in the caseload right now.
            </p>
          )}

          <ul className="mt-6 space-y-2 text-xs leading-relaxed text-slate-500">
            <li>
              • Facts are append-only and dated, so a result can always be reproduced against the
              snapshot it used.
            </li>
            <li>
              • Results carry a hash: if the evaluator ever drifts, the golden fixture fails before a
              navigator sees a wrong answer.
            </li>
            <li>
              • The change memo starts as a draft and is authored by a named caseworker — income PII
              never leaves the reviewer&apos;s queue.
            </li>
          </ul>
        </section>
      </div>
    </main>
  );
}
