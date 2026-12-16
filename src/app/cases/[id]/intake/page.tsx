import Link from "next/link";
import { notFound } from "next/navigation";
import { CASES } from "@/lib/data";
import { CASE_STATUS_LABELS } from "@/lib/types";
import {
  listExtractedFields,
  listIntakeSessionsForCase,
} from "@/lib/intake";
import IntakeConfirmGrid from "@/components/IntakeConfirmGrid";

export const dynamicParams = false;

export function generateStaticParams() {
  return CASES.map((c) => ({ id: c.id }));
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
}

export default async function IntakeConfirmPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const record = CASES.find((c) => c.id === id);
  if (!record) notFound();

  const sessions = await listIntakeSessionsForCase(record.id);
  const session = sessions[0] ?? null;
  const fields = session ? await listExtractedFields(session.id) : [];

  return (
    <main data-testid="intake-page" className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          data-testid="intake-back-to-case"
          href={`/cases/${record.id}`}
          className="text-sm font-medium text-slate-600 underline-offset-4 hover:underline"
        >
          ← Back to case
        </Link>
        <span
          data-testid="intake-case-status"
          className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700"
        >
          {CASE_STATUS_LABELS[record.status]}
        </span>
      </div>

      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
        Intake call → confirmed case file
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        {record.title} · {record.applicant}
      </p>

      {!session ? (
        <section
          data-testid="intake-empty"
          className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-600"
        >
          No intake session has been linked to this case yet. Start the intake call
          recording and consent capture before transcribing.
        </section>
      ) : (
        <>
          <section
            data-testid="intake-session-summary"
            className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-3"
          >
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Recording
              </dt>
              <dd
                data-testid="intake-audio-ref"
                className="mt-1 truncate text-sm text-slate-900"
                title={session.audioRef}
              >
                {session.audioRef}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Duration
              </dt>
              <dd data-testid="intake-duration" className="mt-1 text-sm text-slate-900">
                {formatDuration(session.durationSec)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Consent captured
              </dt>
              <dd data-testid="intake-consent" className="mt-1 text-sm text-slate-900">
                {session.consentCapturedAt || "Not captured — do not transcribe"}
              </dd>
            </div>
          </section>

          <IntakeConfirmGrid caseId={record.id} sessionId={session.id} fields={fields} />
        </>
      )}
    </main>
  );
}
