/**
 * Deterministic validator for the Spec Matrix Compiler.
 *
 * Server-only: imported by `app/cases/[id]/packet/page.tsx` and (later) by
 * `POST /api/cases/[id]/validate`. Client components must never import this
 * module — CopilotPanel may only *propose* field values via lib/copilot.ts.
 *
 * Inputs are pure data (a FormSpec matrix row + a CaseDocument with operator
 * confirmed values and their source assertions), so the same function can run
 * against the in-memory store today and against Postgres later. Future storage
 * shape, unchanged interface (`getFormSpecForCategory`, `getCaseDocument`,
 * `saveCaseDocument`):
 *   form_spec(id pk, authority, version, category)
 *   field_spec(id pk, form_id fk, key, label, format, enum_values text[],
 *              validation_regex, ordinal)
 *   evidence_spec(id pk, field_spec_id fk, kind, description)
 *   case_document(id pk, case_id fk, form_id fk, filled_fields jsonb, updated_at)
 *
 * Invariant: a value with no `sourceAssertionId` fails as "needs_evidence" —
 * the validator never promotes an unsourced value, and nothing is submitted.
 */
import type { CaseDocument, FormSpec } from "@/lib/formSpec";

export type FieldFailureCode = "missing" | "needs_evidence" | "format" | "enum" | "config";

export type FieldFailure = {
  fieldId: string;
  fieldKey: string;
  label: string;
  code: FieldFailureCode;
  message: string;
};

export type ValidationResult = {
  caseId: string;
  formId: string;
  pass: boolean;
  failures: FieldFailure[];
};

type Field = FormSpec["fields"][number];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const PLAIN_AMOUNT = /^-?\d+(\.\d{1,2})?$/;

function failure(field: Field, code: FieldFailureCode, message: string): FieldFailure {
  return { fieldId: field.id, fieldKey: field.key, label: field.label, code, message };
}

function compile(pattern: string): RegExp | null {
  try {
    return new RegExp(pattern);
  } catch {
    return null;
  }
}

function formatProblem(field: Field, value: string): string | null {
  if (field.validationRegex) {
    const re = compile(field.validationRegex);
    if (re && !re.test(value)) {
      return `"${field.label}" does not match the pattern this form requires.`;
    }
  }
  switch (field.format) {
    case "date":
      if (!ISO_DATE.test(value)) return `Enter "${field.label}" as YYYY-MM-DD.`;
      return Number.isNaN(Date.parse(`${value}T00:00:00Z`))
        ? `"${value}" is not a real calendar date.`
        : null;
    case "currency":
      return PLAIN_AMOUNT.test(value)
        ? null
        : `Enter "${field.label}" as a plain amount such as 1250.00 (no $, no commas).`;
    case "enum":
      return (field.enumValues ?? []).includes(value)
        ? null
        : `Choose one of: ${(field.enumValues ?? []).join(", ")}.`;
    case "file":
      return null; // document slot confirmed present; file contents are out of scope
    case "text":
    default:
      return null;
  }
}

export function validateCaseDocument(form: FormSpec, doc: CaseDocument): ValidationResult {
  const failures: FieldFailure[] = [];

  if (doc.formId !== form.id) {
    failures.push({
      fieldId: form.id,
      fieldKey: "",
      label: "Document",
      code: "config",
      message: `This document was filled for ${doc.formId}, not ${form.id}.`,
    });
  }

  for (const field of form.fields) {
    if (field.format === "enum" && (field.enumValues ?? []).length === 0) {
      failures.push(failure(field, "config", `No allowed values are declared for "${field.label}".`));
      continue;
    }
    if (field.validationRegex && !compile(field.validationRegex)) {
      failures.push(
        failure(field, "config", `The validation pattern for "${field.label}" is not a valid expression.`),
      );
      continue;
    }

    const entry = doc.filledFields[field.key];
    const value = (entry?.value ?? "").trim();

    if (value.length === 0) {
      failures.push(failure(field, "missing", `"${field.label}" is required and has not been filled in.`));
      continue;
    }
    if (!entry?.sourceAssertionId) {
      failures.push(
        failure(
          field,
          "needs_evidence",
          `"${field.label}" needs evidence: no source assertion is attached, so a human must confirm it.`,
        ),
      );
    }
    const problem = formatProblem(field, value);
    if (problem) {
      failures.push(failure(field, field.format === "enum" ? "enum" : "format", problem));
    }
  }

  return { caseId: doc.caseId, formId: form.id, pass: failures.length === 0, failures };
}

export function summariseResult(result: ValidationResult): string {
  if (result.pass) return "All fields pass deterministic validation.";
  const n = result.failures.length;
  return `${n} field issue${n === 1 ? "" : "s"} must be fixed before this packet is ready for review.`;
}
