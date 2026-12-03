import { notFound } from "next/navigation";
import { CASES, TEMPLATES } from "@/lib/data";
import CopilotPanel from "@/components/CopilotPanel";
import { CASE_STATUS_LABELS } from "@/lib/types";

export function generateStaticParams() {
  return CASES.map((c) => ({ id: c.id }));
}

export default async function CaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = CASES.find((x) => x.id === id);
  if (!c) notFound();

  return (
    <div data-testid="case-detail">
      <div className="mb-6">
        <div className="text-xs uppercase tracking-wide text-stone-500">{c.category.replace("_", " ")}</div>
        <h1 className="text-2xl font-bold">{c.title}</h1>
        <div className="mt-1 text-sm text-stone-600">
          {c.applicant} · {CASE_STATUS_LABELS[c.status]} · opened {c.createdAt}
        </div>
      </div>
      <p className="mb-8 max-w-3xl text-sm text-stone-700">{c.summary}</p>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border bg-white p-5" data-testid="case-checklist">
          <h2 className="mb-3 text-lg font-semibold">Checklist</h2>
          <ul className="space-y-2 text-sm">
            {c.checklist.map((item) => (
              <li key={item.label} className="flex items-center gap-2">
                <span
                  className={`inline-block h-2 w-2 rounded-full ${item.done ? "bg-green-500" : "bg-stone-300"}`}
                  aria-hidden
                />
                <span className={item.done ? "text-stone-500 line-through" : ""}>{item.label}</span>
              </li>
            ))}
          </ul>
        </section>
        <CopilotPanel caseId={c.id} />
      </div>

      <div className="mt-6 rounded-xl border bg-white p-5 text-sm text-stone-600" data-testid="case-template-note">
        Drafts are built from the {TEMPLATES.find((t) => t.category === c.category)?.name ?? "case template"} and
        always route through analyst review before submission.
      </div>
    </div>
  );
}
