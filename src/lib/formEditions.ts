/**
 * Edition Guard — read-only form edition registry (future-storage helper).
 *
 * Postgres shape this seed will be swapped for, behind the same exports:
 *   form_edition(form_id, edition_id, edition_date, effective_from,
 *     superseded_on NULL, fee_amount_usd, source_url, fields jsonb,
 *     UNIQUE (form_id, edition_date))
 *   case_filing(case_id, form_id, pinned_edition_id NOT NULL, values jsonb,
 *     last_validated_at)
 * Cases persist pinnedEditionId; "current edition" is never resolved at render
 * time or already-filed packets become un-reproducible. Drift is derived at read
 * time in src/lib/validation.ts and never stored. Keeping the registry fresh
 * needs a scheduled agency-page crawl plus a human approval queue — out of scope.
 */

export type FieldSpec = {
  key: string;
  label: string;
  required: boolean;
  format: "text" | "date" | "currency" | "number" | "enum" | "file";
  notes: string;
};

export type FormEdition = {
  formId: string;
  editionId: string;
  editionDate: string; // edition stamp printed on the form
  effectiveFrom: string; // first day the agency accepted this edition
  supersededOn: string | null; // null = still accepted
  feeAmount: number; // whole USD for this edition (0 = no fee)
  sourceUrl: string;
  fields: FieldSpec[];
};

const spec = (
  key: string,
  label: string,
  required: boolean,
  format: FieldSpec["format"],
  notes: string
): FieldSpec => ({ key, label, required, format, notes });

export const FORM_EDITIONS: FormEdition[] = [
  {
    formId: "I-485",
    editionId: "i485-2024-04-01",
    editionDate: "2024-04-01",
    effectiveFrom: "2024-04-01",
    supersededOn: "2025-06-30",
    feeAmount: 1440,
    sourceUrl: "https://www.uscis.gov/i-485",
    fields: [
      spec("alienNumber", "A-Number", true, "text", "7–9 digits, no dashes"),
      spec("dateOfBirth", "Date of birth", true, "date", "MM/DD/YYYY as printed on the form"),
      spec("maritalStatus", "Marital status", true, "enum", "Single / Married / Divorced / Widowed"),
    ],
  },
  {
    formId: "I-485",
    editionId: "i485-2025-07-01",
    editionDate: "2025-07-01",
    effectiveFrom: "2025-07-01",
    supersededOn: null,
    feeAmount: 1620,
    sourceUrl: "https://www.uscis.gov/i-485",
    fields: [
      spec("alienNumber", "A-Number", true, "text", "7–9 digits, no dashes"),
      spec("dateOfBirth", "Date of birth", true, "date", "MM/DD/YYYY as printed on the form"),
      spec("maritalStatus", "Marital status", true, "enum", "Single / Married / Divorced / Widowed"),
      spec("addressHistory5yr", "Five-year address history", true, "text", "New in this edition — prior edition had 3 years"),
    ],
  },
  {
    formId: "I-765",
    editionId: "i765-2025-01-15",
    editionDate: "2025-01-15",
    effectiveFrom: "2025-01-15",
    supersededOn: null,
    feeAmount: 470,
    sourceUrl: "https://www.uscis.gov/i-765",
    fields: [
      spec("eligibilityCategory", "Eligibility category", true, "enum", "e.g. (c)(9), (c)(26)"),
      spec("alienNumber", "A-Number", false, "text", "Optional for first-time filers"),
      spec("i94Number", "I-94 number", false, "text", "11 digits, no dashes"),
    ],
  },
  {
    formId: "SNAP-RD-1",
    editionId: "snap-rd-1-2026-01-01",
    editionDate: "2026-01-01",
    effectiveFrom: "2026-01-01",
    supersededOn: null,
    feeAmount: 0,
    sourceUrl: "https://www.fns.usda.gov/snap/redetermination",
    fields: [
      spec("caseNumber", "State case number", true, "text", "From the county notice"),
      spec("incomeTotal", "Countable monthly income", true, "currency", "Pre-tax, rounded to the dollar"),
      spec("householdSize", "Household size", true, "number", "Must match the county record"),
      spec("residencyAttested", "Residency attested", true, "enum", "Yes / No — affidavit may still be pending"),
    ],
  },
];

export const TODAY_ISO = new Date().toISOString().slice(0, 10);

export function getEditionsForForm(formId: string): FormEdition[] {
  return FORM_EDITIONS.filter((e) => e.formId === formId).sort((a, b) =>
    a.editionDate.localeCompare(b.editionDate)
  );
}

export function getEditionById(editionId: string): FormEdition | undefined {
  return FORM_EDITIONS.find((e) => e.editionId === editionId);
}

export function isSuperseded(edition: FormEdition, asOf: string = TODAY_ISO): boolean {
  return edition.supersededOn !== null && edition.supersededOn <= asOf;
}

/** Latest edition the agency accepts on `asOf`, or the newest registered one. */
export function getCurrentEdition(formId: string, asOf: string = TODAY_ISO): FormEdition | undefined {
  const editions = getEditionsForForm(formId);
  const live = editions.filter((e) => e.effectiveFrom <= asOf && !isSuperseded(e, asOf));
  return live[live.length - 1] ?? editions[editions.length - 1];
}

export function listFormIds(): string[] {
  return Array.from(new Set(FORM_EDITIONS.map((e) => e.formId))).sort();
}
