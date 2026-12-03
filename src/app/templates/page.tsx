import { TEMPLATES } from "@/lib/data";

const CATEGORY_LABEL: Record<string, string> = {
  benefits: "Benefits",
  insurance: "Insurance",
  medical_billing: "Medical billing",
  immigration: "Immigration",
};

export default function TemplatesPage() {
  return (
    <div data-testid="templates-page">
      <h1 className="mb-1 text-2xl font-bold">Templates</h1>
      <p className="mb-6 text-sm text-stone-600">
        Reusable documents the copilot fills from case data — every draft lands in analyst review.
      </p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {TEMPLATES.map((t) => (
          <article key={t.id} className="rounded-xl border bg-white p-5" data-testid={`template-card-${t.id}`}>
            <div className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">
              {CATEGORY_LABEL[t.category]}
            </div>
            <h2 className="font-semibold">{t.name}</h2>
            <p className="mt-1 text-sm text-stone-600">{t.description}</p>
            <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-stone-50 p-3 text-xs text-stone-600">
              {t.body}
            </pre>
          </article>
        ))}
      </div>
    </div>
  );
}
