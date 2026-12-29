import Link from "next/link";
import { notFound } from "next/navigation";
import { CASES } from "@/lib/data";
import { getCaseDocument, getFormSpecForCategory } from "@/lib/formSpec";
import { validateCaseDocument } from "@/lib/validation";

type PageProps = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return CASES.map((c) => ({ id: c.id }));
}

export default async function PacketPage({ params }: PageProps) {
  const { id } = await params;
  const found = CASES.find((c) => c.id === id);
  if (!found) notFound();
  const c = found;

  const spec = getFormSpecForCategory(c.category);
  const document = getCaseDocument(c.id, spec.id);
  const result = validateCaseDocument(spec, document);

  const sourcedCount = spec.fields.filter((f) => {
    const entry = document.filledFields[f.key];
    return Boolean(entry?.value?.trim()) && Boolean(entry?.sourceAssertionId);
  }).length;

  return (
    <main data-testid="packet-page" className="mx-auto max-w-5xl px-6 py-10">
      <Link
        href={`/cases/${c.id}`}
        data-testid="back-to-case"
        className="text-sm font-medium text-slate-600 hover:text-slate-900"
      >
        ← Back to case
      </Link>

      <header className="mt-4 border-b border-slate-200 pb-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
          {spec.authority} · version {spec.version}
        </p>
        <h1 data-testid="packet-title" className="mt-2 text-2xl font-semibold text-slate-900">
          {c.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {c.applicant} · <span data-testid="packet-form-id">{spec.id}</span>
        </p>
      </header>

      <section
        data-testid="validation-status"
        data-pass={result.pass ? "true" : "false"}
        className={`mt-6 rounded-lg border p-4 text-sm ${
          result.pass
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "border-amber-200 bg-amber-50 text-amber-900"
        }`}
      >
        <p className="font-semibold">
          {result.pass ? "Spec check passed" : `${result.failures.length} field(s) need attention`}
        </p>
        <p className="mt-1">
          {sourcedCount} of {spec.fields.length} fields carry a source assertion.
        </p>
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold text-slate-900">Field matrix</h2>
        <div className="mt-3 overflow-hidden rounded-lg border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-2">Field</th>
                <th className="px-4 py-2">Format</th>
                <th className="px-4 py-2">Value</th>
                <th className="px-4 py-2">Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {spec.fields.map((field) => {
                const entry = document.filledFields[field.key];
                const value = entry?.value?.trim() ?? "";
                const sourced = Boolean(value) && Boolean(entry?.sourceAssertionId);
                return (
                  <tr key={field.id} data-testid={`packet-field-${field.key}`}>
                    <td className="px-4 py-3 font-medium text-slate-800">{field.label}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {field.format}
                      {field.enumValues?.length ? ` (${field.enumValues.join(", ")})` : ""}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {value || <span className="italic text-slate-400">needs evidence</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        data-testid={`field-status-${field.key}`}
                        className={sourced ? "text-emerald-700" : "text-amber-700"}
                      >
                        {sourced ? `assertion ${entry?.sourceAssertionId}` : "needs evidence"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section data-testid="validation-failures" className="mt-8">
        <h2 className="text-lg font-semibold text-slate-900">Validator findings</h2>
        {result.failures.length === 0 ? (
          <p data-testid="no-failures" className="mt-2 text-sm text-emerald-700">
            No deterministic failures. A reviewer still signs off before anything is filed.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {result.failures.map((failure, i) => (
              <li
                key={`${failure.fieldKey}-${i}`}
                data-testid={`failure-${failure.fieldKey}`}
                className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
              >
                <span className="font-medium">{failure.fieldKey}</span> — {failure.message}
              </li>
            ))}
          </ul>
        )}
      </section>

      <p data-testid="human-in-the-loop-note" className="mt-8 text-xs text-slate-500">
        Proposals only. Copilot-suggested values must carry a source assertion; nothing on this page
        is submitted automatically.
      </p>
    </main>
  );
}
