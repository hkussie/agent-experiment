import type { Case } from "./types";

/**
 * Pure, side-effect-free filing validation for Edition Guard.
 *
 * The edition shape below is structural on purpose: `src/lib/formEditions.ts`
 * owns the seeded registry (and the future Postgres row shape), while this
 * module only knows what it must inspect. Nothing here fetches, writes, or
 * calls a model — findings are proposals a human resolves before filing.
 */

export type FieldSpec = {
  key: string;
  label: string;
  required: boolean;
  format?: string;
  notes?: string;
};

export type FilingEdition = {
  formId: string;
  editionId: string;
  editionDate: string;
  effectiveFrom: string;
  supersededOn?: string | null;
  feeAmount?: number | null;
  sourceUrl?: string;
  fields: readonly FieldSpec[];
};

export type FilingValues = Readonly<Record<string, unknown>>;

export type FindingSeverity = "blocker" | "warning" | "info";

export type FindingCode =
  | "edition_superseded"
  | "edition_not_yet_effective"
  | "fee_mismatch"
  | "missing_required_field"
  | "unknown_field"
  | "format_mismatch";

export type ValidationFinding = {
  code: FindingCode;
  severity: FindingSeverity;
  field: string | null;
  message: string;
};

export type ValidationResult = {
  caseId: string;
  formId: string;
  editionId: string;
  ok: boolean;
  blockers: number;
  findings: ValidationFinding[];
  checkedAt: string;
};

/** Filing values may carry these keys without matching a FieldSpec. */
const RESERVED_KEYS = new Set<string>(["feePaid"]);

const FORMAT_RULES: Record<string, RegExp> = {
  date: /^\d{4}-\d{2}-\d{2}$/,
  zip: /^\d{5}(-\d{4})?$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  a_number: /^A?\d{8,9}$/,
};

function textOf(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(textOf).filter(Boolean).join(", ");
  return "";
}

function matchesFormat(format: string | undefined, value: string): boolean {
  if (!format) return true;
  const [name, arg] = format.split(":");
  if (name === "digits") {
    return /^\d+$/.test(value) && (!arg || value.length === Number(arg));
  }
  const rule = FORMAT_RULES[name];
  return rule ? rule.test(value) : true;
}

export function validateFiling(
  c: Case,
  edition: FilingEdition,
  values: FilingValues,
  options: { now?: Date } = {},
): ValidationResult {
  const now = options.now ?? new Date();
  const today = now.toISOString().slice(0, 10);
  const findings: ValidationFinding[] = [];

  if (edition.supersededOn && edition.supersededOn <= today) {
    findings.push({
      code: "edition_superseded",
      severity: "blocker",
      field: null,
      message: `${edition.formId} edition ${edition.editionId} was superseded on ${edition.supersededOn}; re-pin to the current edition before filing.`,
    });
  }

  if (edition.effectiveFrom > today) {
    findings.push({
      code: "edition_not_yet_effective",
      severity: "warning",
      field: null,
      message: `Edition ${edition.editionId} is not effective until ${edition.effectiveFrom}.`,
    });
  }

  const specByKey = new Map(edition.fields.map((spec) => [spec.key, spec]));

  for (const spec of edition.fields) {
    const value = textOf(values[spec.key]);
    if (!value) {
      if (spec.required) {
        findings.push({
          code: "missing_required_field",
          severity: "blocker",
          field: spec.key,
          message: `${spec.label} is required on ${edition.formId} edition ${edition.editionId}.`,
        });
      }
      continue;
    }
    if (!matchesFormat(spec.format, value)) {
      findings.push({
        code: "format_mismatch",
        severity: "blocker",
        field: spec.key,
        message: `${spec.label} does not match the expected format "${spec.format}".`,
      });
    }
  }

  for (const key of Object.keys(values)) {
    if (RESERVED_KEYS.has(key) || specByKey.has(key)) continue;
    if (!textOf(values[key])) continue;
    findings.push({
      code: "unknown_field",
      severity: "warning",
      field: key,
      message: `Field "${key}" is not defined on ${edition.formId} edition ${edition.editionId}; confirm it was not carried over from another form.`,
    });
  }

  const rawFee = textOf(values.feePaid);
  const expectedFee = typeof edition.feeAmount === "number" ? edition.feeAmount : null;
  if (rawFee !== "" && expectedFee !== null && Number(rawFee) !== expectedFee) {
    findings.push({
      code: "fee_mismatch",
      severity: "blocker",
      field: "feePaid",
      message: `Fee paid ${rawFee} does not match the ${expectedFee} listed for edition ${edition.editionId}.`,
    });
  }

  const blockers = findings.filter((f) => f.severity === "blocker").length;

  return {
    caseId: c.id,
    formId: edition.formId,
    editionId: edition.editionId,
    ok: blockers === 0,
    blockers,
    findings,
    checkedAt: now.toISOString(),
  };
}
