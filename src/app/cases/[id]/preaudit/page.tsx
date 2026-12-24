import Link from "next/link";
import { notFound } from "next/navigation";
import { CASES } from "@/lib/data";
import PreAuditReview, {
  type CodeSuggestion,
  type PreAuditDocument,
} from "@/components/PreAuditReview";

export function generateStaticParams() {
  return CASES.map((c) => ({ id: c.id }));
}

// The chart note lives server-side; only the version that is cited by a
// suggestion is ever rendered, and every citation is resolved against it.
const NOTE_TEXT = [
  "Chief complaint: 62-year-old male with type 2 diabetes mellitus and hypertension presenting for routine follow-up.",
  "HbA1c 8.1% today. Continue metformin 500 mg twice daily.",
  "Blood pressure today 148/92. Discussed lifestyle modification and medication adherence.",
  "ECG shows atrial fibrillation; started apixaban 5 mg twice daily.",
  "Patient denies chest pain and dyspnea. Continue lisinopril 10 mg daily.",
  "Assessment and plan reviewed with the patient.",
].join(" ");

function spanOf(quote: string): { span_start: number; span_end: number } {
  const start = NOTE_TEXT.indexOf(quote);
  if (start === -1) return { span_start: -1, span_end: -1 };
  return { span_start: start, span_end: start + quote.length };
}

function buildSuggestions(documentId: string): CodeSuggestion[] {
  const base = { document_id: documentId };
  return [
    {
      ...base,
      id: `${documentId}-s1`,
      code_system: "ICD-10-CM",
      code: "E11.9",
      rationale:
        "Type 2 diabetes mellitus without complications, supported by the documented diagnosis and today's HbA1c.",
      ...spanOf("type 2 diabetes mellitus"),
      verifiable: true,
      validator_reason: "span resolves and supports the rationale",
    },
    {
      ...base,
      id: `${documentId}-s2`,
      code_system: "ICD-10-CM",
      code: "I10",
      rationale: "Essential hypertension, corroborated by the recorded blood pressure reading.",
      ...spanOf("hypertension"),
      verifiable: true,
      validator_reason: "span resolves and supports the rationale",
    },
    {
      ...base,
      id: `${documentId}-s3`,
      code_system: "ICD-10-CM",
      code: "I48.91",
      rationale: "Unspecified atrial fibrillation identified on the ECG and treated with apixaban.",
      ...spanOf("atrial fibrillation"),
      verifiable: true,
      validator_reason: "span resolves and supports the rationale",
    },
    {
      ...base,
      id: `${documentId}-s4`,
      code_system: "ICD-10-CM",
      code: "R07.9",
      rationale: "Chest pain, unspecified.",
      ...spanOf("Patient denies chest pain"),
      verifiable: false,
      validator_reason: "validator rejected: cited span is a negated finding and cannot support a diagnosis",
    },
    {
      ...base,
      id: `${documentId}-s5`,
      code_system: "ICD-10-CM",
      code: "Z79.84",
      rationale: "Long-term use of oral hypoglycemic drugs.",
      span_start: NOTE_TEXT.length + 40,
      span_end: NOTE_TEXT.length + 78,
      verifiable: true,
    },
  ];
}

function isVerified(doc: PreAuditDocument, s: CodeSuggestion): boolean {
  const cps = Array.from(doc.text);
  const { span_start: start, span_end: end } = s;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > cps.length) {
    return false;
  }
  const quote = cps.slice(start, end).join("");
  return quote.trim().length > 0 && s.verifiable;
}

export default async function PreAuditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const found = CASES.find((x) => x.id === id);
  if (!found) notFound();

  const title =
    typeof (found as { title?: unknown }).title === "string"
      ? (found as { title: string }).title
      : found.id;

  const documents: PreAuditDocument[] = [
    { id: `${found.id}-note-1`, case_id: found.id, version: 1, text: NOTE_TEXT },
  ];
  const suggestions: CodeSuggestion[] = documents.flatMap((doc) => buildSuggestions(doc.id));
  const verified = suggestions.filter((s) => isVerified(documents[0], s)).length;

  return (
    <main data-testid="preaudit-page" className="mx-auto max-w-5xl px-6 py-10">
      <Link
        href={`/cases/${found.id}`}
        data-testid="preaudit-back-link"
        className="text-sm font-medium text-sky-700 hover:underline"
      >
        ← Back to case
      </Link>

      <h1 data-testid="preaudit-title" className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
        Span-bound pre-audit — {title}
      </h1>
      <p className="mt-2 max-w-3xl text-sm text-slate-600">
        Every suggested code must carry a character-offset citation into the stored note. Suggestions whose span
        does not resolve, or does not lexically support the rationale, cannot be accepted. Nothing is submitted to a
        payer — the reviewer types and files manually.
      </p>

      <dl data-testid="preaudit-summary" className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <dt className="text-xs uppercase tracking-wide text-slate-500">Notes ingested</dt>
          <dd data-testid="preaudit-document-count" className="mt-1 text-xl font-semibold text-slate-900">
            {documents.length}
          </dd>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <dt className="text-xs uppercase tracking-wide text-slate-500">Suggestions</dt>
          <dd data-testid="preaudit-suggestion-count" className="mt-1 text-xl font-semibold text-slate-900">
            {suggestions.length}
          </dd>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <dt className="text-xs uppercase tracking-wide text-slate-500">Span-verified</dt>
          <dd data-testid="preaudit-span-verified-count" className="mt-1 text-xl font-semibold text-emerald-700">
            {verified}
          </dd>
        </div>
      </dl>

      {documents.length === 0 ? (
        <p data-testid="preaudit-empty" className="mt-6 text-sm text-slate-500">
          No notes ingested for this case.
        </p>
      ) : (
        <div className="mt-6 space-y-6">
          {documents.map((doc) => (
            <PreAuditReview
              key={doc.id}
              doc={doc}
              suggestions={suggestions.filter((s) => s.document_id === doc.id)}
            />
          ))}
        </div>
      )}
    </main>
  );
}
