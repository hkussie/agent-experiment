import type { Case } from "./types";

/**
 * Mock persistence adapter for the Run Sheet feature. Future Postgres shape:
 *   form_spec(id, agency, form_number, edition_date, superseded_by -> form_spec.id, published_by -> user)
 *   form_field(id, form_spec_id -> form_spec, label, value_type, required, constraints jsonb, source_case_field)
 *   run_sheet(id, case_id -> case, form_spec_id -> form_spec, form_edition_date, generated_at, status)
 *   run_step(id, run_sheet_id -> run_sheet, field_id -> form_field, resolved_value, checked, ordinal)
 *   submission_attempt(id, case_id, form_spec_id, performed_by, performed_at, outcome, rejection_cause)
 * run_sheet.form_edition_date pins history: publishing a new edition never rewrites past sheets.
 * Publishing needs a preparer session (auth required, src/lib/session.ts) and writes through
 * src/app/api/formspec/**. Nothing here submits to a portal — a run sheet is a proposal.
 */

export type FieldValueType = "text" | "date" | "number" | "select" | "checkbox";
export type CaseSourceField = "applicant" | "title" | "id" | "createdAt" | "checklist";

export type FormField = {
  id: string;
  label: string;
  valueType: FieldValueType;
  required: boolean;
  constraints: string;
  sourceCaseField?: CaseSourceField;
};

export type FormSpec = {
  id: string;
  agency: string;
  formNumber: string;
  editionDate: string;
  supersededBy: string | null;
  publishedBy: string;
  fields: FormField[];
};

export type RunSheetStatus = "draft" | "in_progress" | "ready_to_file" | "filed";

export type RunStep = {
  id: string;
  fieldId: string;
  ordinal: number;
  label: string;
  resolvedValue: string;
  checked: boolean;
};

export type RunSheet = {
  id: string;
  caseId: string;
  formSpecId: string;
  formEditionDate: string;
  generatedAt: string;
  status: RunSheetStatus;
  steps: RunStep[];
};

export type SubmissionOutcome = "accepted" | "rejected" | "rfe";

export type SubmissionAttempt = {
  id: string;
  caseId: string;
  formSpecId: string;
  performedBy: string;
  performedAt: string;
  outcome: SubmissionOutcome;
  rejectionCause: string | null;
};

const I485_FIELDS: FormField[] = [
  { id: "fld-i485-1", label: "Applicant full legal name", valueType: "text", required: true, constraints: "as printed on passport", sourceCaseField: "applicant" },
  { id: "fld-i485-2", label: "A-Number", valueType: "text", required: true, constraints: "8 digits, no dashes" },
  { id: "fld-i485-3", label: "Evidence index", valueType: "text", required: true, constraints: "one item per line", sourceCaseField: "checklist" },
];

export const FORMS: FormSpec[] = [
  { id: "form-i485-sup-a-2026", agency: "USCIS", formNumber: "I-485 Supplement A", editionDate: "2026-09-01", supersededBy: null, publishedBy: "preparer:j.okafor", fields: I485_FIELDS },
  { id: "form-i485-sup-a-2024", agency: "USCIS", formNumber: "I-485 Supplement A", editionDate: "2024-04-01", supersededBy: "form-i485-sup-a-2026", publishedBy: "preparer:j.okafor", fields: I485_FIELDS },
  {
    id: "form-med-redet-2026", agency: "State Medicaid (county portal)", formNumber: "MED-REDET-1", editionDate: "2026-01-15", supersededBy: null, publishedBy: "preparer:r.alvarez",
    fields: [
      { id: "fld-med-1", label: "Head of household", valueType: "text", required: true, constraints: "matches case file", sourceCaseField: "applicant" },
      { id: "fld-med-2", label: "Case reference", valueType: "text", required: true, constraints: "portal reference, 6+ chars", sourceCaseField: "id" },
      { id: "fld-med-3", label: "Income evidence attached", valueType: "checkbox", required: true, constraints: "last 3 pay stubs", sourceCaseField: "checklist" },
    ],
  },
];

export const RUN_SHEETS: RunSheet[] = [
  {
    id: "rs-case-1045-form-i485-sup-a-2024",
    caseId: "case-1045",
    formSpecId: "form-i485-sup-a-2024",
    formEditionDate: "2024-04-01",
    generatedAt: "2026-11-30T15:04:00.000Z",
    status: "in_progress",
    steps: [
      { id: "fld-i485-1", fieldId: "fld-i485-1", ordinal: 1, label: "Applicant full legal name", resolvedValue: "Ama Osei", checked: true },
      { id: "fld-i485-2", fieldId: "fld-i485-2", ordinal: 2, label: "A-Number", resolvedValue: "", checked: false },
      { id: "fld-i485-3", fieldId: "fld-i485-3", ordinal: 3, label: "Evidence index", resolvedValue: "[ ] Confirm civil documents", checked: false },
    ],
  },
];

export const SUBMISSION_ATTEMPTS: SubmissionAttempt[] = [
  {
    id: "att-1045-1",
    caseId: "case-1045",
    formSpecId: "form-i485-sup-a-2024",
    performedBy: "preparer:r.alvarez",
    performedAt: "2026-11-18",
    outcome: "rejected",
    rejectionCause: "Filed on the superseded 2024 edition; USCIS rejected for an expired form edition.",
  },
];

export function getFormSpec(id: string): FormSpec | undefined {
  return FORMS.find((f) => f.id === id);
}

export function getRunSheet(id: string): RunSheet | undefined {
  return RUN_SHEETS.find((r) => r.id === id);
}

export function runSheetsForCase(caseId: string): RunSheet[] {
  return RUN_SHEETS.filter((r) => r.caseId === caseId);
}

/** Follows supersededBy links to the currently published edition. */
export function latestEdition(form: FormSpec): FormSpec {
  let current = form;
  const seen = new Set<string>();
  while (current.supersededBy && !seen.has(current.id)) {
    seen.add(current.id);
    const next = getFormSpec(current.supersededBy);
    if (!next) break;
    current = next;
  }
  return current;
}

/** Non-null when the sheet is pinned to a withdrawn edition. */
export function editionNotice(form: FormSpec): string | null {
  const latest = latestEdition(form);
  if (latest.id === form.id) return null;
  return `Edition ${form.editionDate} was superseded by the ${latest.editionDate} edition of ${latest.formNumber}. Re-verify every value against the current form before filing.`;
}

export function resolveFieldValue(field: FormField, c: Case): string {
  switch (field.sourceCaseField) {
    case "applicant":
      return c.applicant;
    case "title":
      return c.title;
    case "id":
      return c.id;
    case "createdAt":
      return c.createdAt;
    case "checklist":
      return c.checklist.map((i) => `${i.done ? "[x]" : "[ ]"} ${i.label}`).join("\n");
    default:
      return "";
  }
}

export function fieldStatus(field: FormField, value: string): "ok" | "missing" {
  return field.required && value.trim().length === 0 ? "missing" : "ok";
}

export function buildRunSheet(form: FormSpec, c: Case, generatedAt = "2026-12-02T00:00:00.000Z"): RunSheet {
  return {
    id: `rs-${c.id}-${form.id}`,
    caseId: c.id,
    formSpecId: form.id,
    formEditionDate: form.editionDate,
    generatedAt,
    status: "draft",
    steps: form.fields.map((field, index) => ({
      id: field.id,
      fieldId: field.id,
      ordinal: index + 1,
      label: field.label,
      resolvedValue: resolveFieldValue(field, c),
      checked: false,
    })),
  };
}

/** Pure checkoff: returns a new sheet, never mutates the seed array. */
export function toggleStep(sheet: RunSheet, fieldId: string): RunSheet {
  const steps = sheet.steps.map((s) => (s.fieldId === fieldId ? { ...s, checked: !s.checked } : s));
  const checkedCount = steps.filter((s) => s.checked).length;
  const status: RunSheetStatus = checkedCount === steps.length ? "ready_to_file" : checkedCount > 0 ? "in_progress" : "draft";
  return { ...sheet, steps, status };
}

export function outstandingSteps(sheet: RunSheet): RunStep[] {
  return sheet.steps.filter((s) => !s.checked);
}
