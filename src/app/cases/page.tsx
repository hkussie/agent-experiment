import { CASES } from "@/lib/data";
import { CASE_STATUS_LABELS, type CaseStatus } from "@/lib/types";

const STATUS_TONE: Record<CaseStatus, string> = {
  intake: "bg-stone-100 text-stone-700",
  gathering_docs: "bg-amber-100 text-amber-800",
  in_review: "bg-blue-100 text-blue-800",
  determination_sent: "bg-green-100 text-green-800",
  closed: "bg-neutral-200 text-neutral-600",
};

export default function CasesPage() {
  return (
    <div data-testid="cases-page">
      <h1 className="mb-1 text-2xl font-bold">Cases</h1>
      <p className="mb-6 text-sm text-stone-600">Open casework across benefits, insurance, billing, and immigration.</p>
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2" data-testid="case-grid">
        {CASES.map((c) => (
          <li key={c.id}>
            <a
              href={`/cases/${c.id}`}
              className="block h-full rounded-xl border bg-white p-5 transition hover:border-stone-300 hover:shadow-sm"
              data-testid={`case-card-${c.id}`}
            >
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_TONE[c.status]}`}>
                  {CASE_STATUS_LABELS[c.status]}
                </span>
                <span className="text-xs text-stone-500">{c.category.replace("_", " ")}</span>
              </div>
              <div className="font-semibold">{c.title}</div>
              <p className="mt-1 line-clamp-2 text-sm text-stone-600">{c.summary}</p>
              <div className="mt-3 text-xs text-stone-500">
                {c.checklist.filter((i) => i.done).length}/{c.checklist.length} checklist items complete
              </div>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
