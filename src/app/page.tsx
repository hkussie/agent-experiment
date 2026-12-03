import { CASES, TEMPLATES } from "@/lib/data";
import { CASE_STATUS_LABELS } from "@/lib/types";
import StatCard from "@/components/StatCard";

export default function HomePage() {
  const open = CASES.filter((c) => c.status !== "closed");
  const outstanding = open.reduce((sum, c) => sum + c.checklist.filter((i) => !i.done).length, 0);

  return (
    <div data-testid="dashboard">
      <h1 className="mb-1 text-2xl font-bold">CasePilot Dashboard</h1>
      <p className="mb-6 text-sm text-stone-600">
        AI-backed casework — analysts without credentials, backed by automation.
      </p>
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Active cases" value={String(open.length)} testId="stat-active-cases" />
        <StatCard label="Outstanding checklist items" value={String(outstanding)} testId="stat-outstanding" />
        <StatCard label="Templates available" value={String(TEMPLATES.length)} testId="stat-templates" />
      </div>

      <h2 className="mb-3 text-lg font-semibold">Cases in flight</h2>
      <ul className="divide-y rounded-xl border bg-white">
        {open.map((c) => (
          <li key={c.id} className="flex items-center justify-between px-5 py-3" data-testid="dashboard-case-row">
            <div>
              <div className="font-medium">{c.title}</div>
              <div className="text-xs text-stone-500">
                {c.applicant} · opened {c.createdAt}
              </div>
            </div>
            <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium">
              {CASE_STATUS_LABELS[c.status]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
