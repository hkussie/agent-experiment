import type { Metadata } from "next";
import Link from "next/link";
import SpecDriftReview from "@/components/SpecDriftReview";
import {
  SPEC_ASSERTIONS,
  SPEC_CHANGES,
  SPEC_DOCUMENTS,
  runCaseRecheck,
  type CaseRecord,
} from "@/lib/spec-registry";

export const metadata: Metadata = {
  title: "Spec Drift Registry — CasePilot",
  description:
    "Versioned form editions, filing fees, photo specs, and filing addresses, with automatic open-case recheck.",
};

const SEVERITY_STYLES: Record<string, string> = {
  high: "bg-red-100 text-red-800 ring-red-200",
  medium: "bg-amber-100 text-amber-800 ring-amber-200",
  low: "bg-slate-100 text-slate-700 ring-slate-200",
};

function severityClass(severity: string): string {
  return SEVERITY_STYLES[severity] ?? SEVERITY_STYLES.low;
}

const DEMO_CASE: CaseRecord = {
  id: "CASE-2025-0142",
  title: "R. Alvarez — I-130 / I-485 family petition",
  values: [
    { formId: "I-90", field: "Edition date", value: "08/30/2024" },
    { formId: "I-90", field: "Filing fee", value: "$455" },
    { formId: "N-400", field: "Edition date", value: "08/30/2024" },
    { formId: "I-765", field: "Edition date", value: "08/30/2024" },
    { formId: "I-130", field: "Filing fee", value: "$535" },
    { formId: "N-400", field: "Photo size", value: "2 x 2 inches, off-white background" },
    { formId: "I-130", field: "Filing address", value: "USCIS Phoenix Lockbox" },
  ],
};

export default function SpecsPage() {
  const activeAssertions = SPEC_ASSERTIONS.filter((assertion) => !assertion.effectiveTo).length;
  const highSeverity = SPEC_CHANGES.filter((change) => change.severity === "high").length;
  const recheckRows = runCaseRecheck(DEMO_CASE);

  const stats = [
    { id: "spec-stat-documents", label: "Authority docs", value: SPEC_DOCUMENTS.length },
    { id: "spec-stat-assertions", label: "Active assertions", value: activeAssertions },
    { id: "spec-stat-changes", label: "Detected changes", value: SPEC_CHANGES.length },
    { id: "spec-stat-high-severity", label: "High severity", value: highSeverity },
  ];

  return (
    <main data-testid="specs-page" className="mx-auto max-w-6xl px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Registry</p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">Spec Drift Registry</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Versioned form editions, filing fees, photo specs, and filing addresses. Rechecking an
            open case is advisory only — CasePilot never files or submits anything automatically.
          </p>
        </div>
        <Link
          data-testid="specs-back-to-cases"
          href="/cases"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Open cases
        </Link>
      </header>

      <section aria-label="Registry summary" className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.id}
            data-testid={stat.id}
            className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <p className="text-xs uppercase tracking-wide text-slate-500">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-slate-900">Tracked authority documents</h2>
        <p className="mt-1 text-sm text-slate-600">
          Seeded snapshots. Scheduled ingestion from agency sites is out of scope for this build.
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {SPEC_DOCUMENTS.map((doc) => (
            <li
              key={doc.id}
              data-testid={`spec-document-${doc.id}`}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <p className="text-sm font-semibold text-slate-900">{doc.authority}</p>
              <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">{doc.docType}</p>
              <p className="mt-2 break-all text-xs text-indigo-700">{doc.url}</p>
              <p className="mt-1 text-xs text-slate-500">First seen {doc.firstSeenAt}</p>
            </li>
          ))}
        </ul>
      </section>

      <section data-testid="spec-changes-section" className="mt-10">
        <h2 className="text-lg font-semibold text-slate-900">Detected spec changes</h2>
        <p className="mt-1 text-sm text-slate-600">
          Old value vs. newly detected value for each assertion. Diffs are proposals pending human
          confirmation.
        </p>
        <ul className="mt-4 space-y-3">
          {SPEC_CHANGES.map((change) => (
            <li
              key={change.id}
              data-testid={`spec-change-${change.id}`}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-900">{change.assertionId}</p>
                <span
                  data-testid={`spec-change-severity-${change.id}`}
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ${severityClass(change.severity)}`}
                >
                  {change.severity}
                </span>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <p className="rounded-lg bg-red-50 p-2 text-xs text-red-800 line-through">
                  {change.oldValue}
                </p>
                <p className="rounded-lg bg-emerald-50 p-2 text-xs text-emerald-800">
                  {change.newValue}
                </p>
              </div>
              <p className="mt-2 text-xs text-slate-500">Detected {change.detectedAt}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-semibold text-slate-900">Open-case recheck</h2>
        <p className="mt-1 text-sm text-slate-600">
          Every open case is compared against the current registry. Drift flags are surfaced to a
          human reviewer and never trigger an automatic filing.
        </p>
        <div className="mt-4">
          <SpecDriftReview
            caseId={DEMO_CASE.id}
            caseTitle={DEMO_CASE.title ?? DEMO_CASE.id}
            rows={recheckRows}
            changes={SPEC_CHANGES}
            checkedAt="2025-02-03 09:15 UTC"
          />
        </div>
      </section>
    </main>
  );
}
