import Link from "next/link";
import { notFound } from "next/navigation";
import IntakeConfirm from "@/components/IntakeConfirm";
import { CASES } from "@/lib/data";
import { buildIntakeSession, INTAKE_SESSION } from "@/lib/intake";

type PageProps = {
  params: Promise<{ id: string }>;
};

export function generateStaticParams() {
  return CASES.map((c) => ({ id: c.id }));
}

export default async function CaseIntakePage({ params }: PageProps) {
  const { id } = await params;
  const intakeCase = CASES.find((c) => c.id === id);

  if (!intakeCase) {
    notFound();
  }

  // Persistence boundary: the case comes from lib/data.ts, the intake session from
  // lib/intake.ts (future intake_sessions / intake_fields tables). Nothing is written
  // back to the Case here — confirmation state stays in the client island until the
  // server-side confirm route ships.
  const session = await buildIntakeSession(intakeCase);

  return (
    <main data-testid="intake-page" className="mx-auto flex max-w-5xl flex-col gap-6 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Voice intake review
          </p>
          <h1 className="text-2xl font-semibold text-slate-900" data-testid="intake-case-title">
            {intakeCase.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Applicant: <span data-testid="intake-case-applicant">{intakeCase.applicant}</span>
          </p>
        </div>
        <Link
          href={`/cases/${intakeCase.id}`}
          data-testid="intake-back-link"
          className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
        >
          Back to case
        </Link>
      </div>

      <p
        data-testid="intake-auth-notice"
        className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
      >
        Fake session active — transcripts are PII/PHI. Auth, per-org retention windows, and
        an immutable confirmation audit are required before this screen sees real calls.
      </p>

      {session ? (
        <IntakeConfirm
          sessionId={session.id}
          caseId={intakeCase.id}
          transcriptText={session.transcriptText}
          durationSec={session.durationSec}
          audioRef={session.audioRef}
          reviewer={INTAKE_SESSION.user.name}
          fields={session.extractedFields}
        />
      ) : (
        <section
          data-testid="intake-empty"
          className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center"
        >
          <h2 className="text-base font-semibold text-slate-900">No intake call on file</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            This case was not created from a recorded call. Voice intake sessions appear here
            once a consented recording has been transcribed.
          </p>
        </section>
      )}
    </main>
  );
}
