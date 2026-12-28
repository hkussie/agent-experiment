import Link from "next/link";
import { notFound } from "next/navigation";
import { CASES } from "@/lib/data";
import { FORMS, RUN_SHEETS } from "@/lib/formspec";
import RunSheetPanel from "@/components/RunSheetPanel";

export function generateStaticParams() {
  return CASES.map((c) => ({ id: c.id }));
}

export default async function RunSheetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const record = CASES.find((c) => c.id === id);
  if (!record) notFound();

  const runSheet = RUN_SHEETS.find((r) => r.caseId === record.id);
  const spec = runSheet ? FORMS.find((f) => f.id === runSheet.formSpecId) : undefined;
  const newerEdition =
    spec && spec.supersededBy ? FORMS.find((f) => f.id === spec.supersededBy) : undefined;

  return (
    <main data-testid="runsheet-page" className="mx-auto w-full max-w-3xl px-6 py-10">
      <Link
        href={`/cases/${record.id}`}
        data-testid="runsheet-back-link"
        className="text-sm text-slate-600 hover:text-slate-900"
      >
        ← {record.title}
      </Link>

      <h1 className="mt-4 text-2xl font-semibold text-slate-900">Run sheet</h1>
      <p className="mt-1 text-sm text-slate-600" data-testid="runsheet-subtitle">
        {record.applicant} — a human-executed field plan for the government portal. Nothing here
        is filed automatically.
      </p>

      <dl className="mt-6 grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-white p-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Form</dt>
          <dd data-testid="runsheet-form-number" className="mt-1 text-slate-900">
            {spec ? `${spec.formNumber} — ${spec.agency}` : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Edition</dt>
          <dd data-testid="runsheet-edition-date" className="mt-1 text-slate-900">
            {spec ? spec.editionDate : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Generated at
          </dt>
          <dd data-testid="runsheet-generated-at" className="mt-1 text-slate-900">
            {runSheet ? runSheet.generatedAt : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Status</dt>
          <dd data-testid="runsheet-status" className="mt-1 text-slate-900">
            {runSheet ? runSheet.status : "not_started"}
          </dd>
        </div>
      </dl>

      {newerEdition && (
        <div
          data-testid="runsheet-superseded-banner"
          role="status"
          className="mt-6 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p className="font-semibold">Superseded edition</p>
          <p data-testid="runsheet-edition-warning" className="mt-1">
            This run sheet stays pinned to the {spec?.editionDate} edition of {spec?.formNumber}.
            The portal now accepts the {newerEdition.editionDate} edition — compare every value
            before you file and log a new submission attempt if it is rejected.
          </p>
        </div>
      )}

      {runSheet && spec ? (
        <RunSheetPanel runSheet={runSheet} formSpec={spec} />
      ) : (
        <div
          data-testid="runsheet-empty"
          className="mt-6 rounded-lg border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600"
        >
          No run sheet has been generated for this case yet. Generation runs server-side in a
          later slice so the plan is always compiled from a published form edition.
        </div>
      )}

      <p data-testid="runsheet-disclaimer" className="mt-8 text-xs text-slate-500">
        Checkoff state is local to this page for now. Logging a submission attempt and publishing
        a new form edition move behind the API routes plus a preparer session (auth required) —
        out of scope in this slice. Documents are never uploaded here.
      </p>
    </main>
  );
}
