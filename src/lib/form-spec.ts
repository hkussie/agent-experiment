/**
 * Domain model for the Form Spec Compiler — deterministic, field-level
 * validation of intake packets before a human submits anything.
 *
 * Everything in this module is plain, JSON-serializable data: regex sources are
 * strings (never `RegExp` instances) and conditional rules are declarative, no
 * callbacks. That keeps the exact shapes round-trippable through Postgres
 * `jsonb` columns when the mock persistence layer is swapped for a database
 * adapter behind `src/lib/form-data.ts`.
 *
 * Target schema (documented in form-data.ts as well):
 *   form_specs(id, version, jsonb, unique(id, version))
 *   packets(id, case_id, form_spec_id, submitted_at, fields jsonb)
 *   validation_runs(packet_id, spec_version, findings jsonb, created_at)
 *
 * The validator that consumes these types lives in `src/lib/validate.ts` and is
 * pure + synchronous, so it can move behind `POST /api/packets/validate`
 * later with no call-site change. Findings are advisory only: nothing is
 * auto-submitted (human-in-the-loop invariant).
 */

export type FieldType = "text" | "date" | "number" | "enum";

/** Declarative conditional-requiredness; serializable, no callbacks. */
export type RequiredIf = {
  field: string;
  equals?: string;
  notEquals?: string;
};

export type FieldConstraint = {
  key: string;
  label: string;
  type: FieldType;
  /** Regex *source*; compiled by the validator so specs stay plain JSON. */
  regex?: string;
  /** Human-readable hint shown beside the field; never machine-parsed. */
  regexHint?: string;
  requiredIf?: RequiredIf;
  /** For `date` fields: max age in days relative to the packet's submittedAt. */
  maxAgeDays?: number;
  /** Allowed values for `enum` fields. */
  enumValues?: string[];
  /** Inclusive bounds for `number` fields. */
  min?: number;
  max?: number;
};

export type CrossRuleKind =
  | "fields_match"
  | "date_order"
  | "at_least_one_of"
  | "required_together";

export type CrossRule = {
  id: string;
  kind: CrossRuleKind;
  /** Field keys in evaluation order; exact meaning depends on `kind`. */
  fields: string[];
  message: string;
};

export type FormSpec = {
  id: string;
  /** Specs are versioned; every validation run must record which one ran. */
  version: string;
  name: string;
  agency: string;
  fields: FieldConstraint[];
  crossRules: CrossRule[];
};

export type Packet = {
  id: string;
  caseId: string;
  formSpecId: string;
  /** ISO date (yyyy-mm-dd) the packet was assembled; anchors maxAgeDays checks. */
  submittedAt: string;
  fields: Record<string, string>;
};

export type FindingSeverity = "error" | "warning";

export type ValidationFinding = {
  fieldKey: string;
  severity: FindingSeverity;
  message: string;
};

export const SEVERITY_LABELS: Record<FindingSeverity, string> = {
  error: "Error",
  warning: "Warning",
};

/** Stable audit key, e.g. "i485-supplement@2026.1". */
export function formSpecKey(spec: Pick<FormSpec, "id" | "version">): string {
  return `${spec.id}@${spec.version}`;
}

/** True when the field's requiredIf condition matches the packet's values. */
export function isConditionallyRequired(
  constraint: FieldConstraint,
  values: Record<string, string>,
): boolean {
  if (!constraint.requiredIf) return false;
  const { field, equals, notEquals } = constraint.requiredIf;
  const actual = (values[field] ?? "").trim();
  if (equals !== undefined) return actual === equals;
  if (notEquals !== undefined) return actual !== "" && actual !== notEquals;
  return actual !== "";
}
