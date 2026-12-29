import { TEMPLATES } from "@/lib/data";
import type { Case } from "@/lib/types";

export type FieldFormat = "date" | "currency" | "enum" | "text" | "file";

export type EvidenceSpec = {
  id: string;
  kind: "document" | "attestation" | "assertion";
  description: string;
};

export type FieldSpec = {
  id: string;
  formId: string;
  key: string;
  label: string;
  format: FieldFormat;
  enumValues?: string[];
  validationRegex?: string;
  requiredEvidence: EvidenceSpec[];
  ordinal: number;
};

export type FormSpec = {
  id: string;
  authority: string;
  version: string;
  category: Case["category"];
  name: string;
  fields: FieldSpec[];
};

export type FilledField = { value: string; sourceAssertionId?: string };

export type CaseDocument = {
  caseId: string;
  formId: string;
  documentId: string;
  filledFields: Record<string, FilledField>;
  updatedAt: string;
};

type EvidenceInput = Omit<EvidenceSpec, "id">;
type FieldInput = Omit<FieldSpec, "id" | "formId" | "ordinal" | "requiredEvidence"> & {
  evidence: EvidenceInput[];
};

function buildFields(formId: string, inputs: FieldInput[]): FieldSpec[] {
  return inputs.map((input, ordinal) => ({
    id: `${formId}.${input.key}`,
    formId,
    key: input.key,
    label: input.label,
    format: input.format,
    enumValues: input.enumValues,
    validationRegex: input.validationRegex,
    ordinal,
    requiredEvidence: input.evidence.map((e, i) => ({ ...e, id: `${formId}.${input.key}.ev${i}` })),
  }));
}

export const FORM_SPECS: FormSpec[] = [
  {
    id: "form-i864", authority: "USCIS", version: "2024-04", category: "immigration",
    name: "I-864 Affidavit of Support",
    fields: buildFields("form-i864", [
      { key: "sponsor_name", label: "Sponsor full legal name", format: "text", evidence: [{ kind: "assertion", description: "Passport or LPR card shows the identical name" }] },
      { key: "sponsor_status", label: "Sponsor status", format: "enum", enumValues: ["us_citizen", "lawful_permanent_resident"], evidence: [{ kind: "document", description: "Passport bio page or green card copy" }] },
      { key: "date_of_birth", label: "Sponsor date of birth", format: "date", evidence: [{ kind: "assertion", description: "DOB captured in intake notes" }] },
      { key: "household_size", label: "Household size", format: "text", validationRegex: "^(?:[1-9]|1[0-9])$", evidence: [{ kind: "attestation", description: "Signed household composition statement" }] },
      { key: "total_income", label: "Total household income (annual)", format: "currency", evidence: [{ kind: "document", description: "Latest federal tax return, all schedules" }] },
    ]),
  },
  {
    id: "form-cms1500", authority: "CMS", version: "02/12", category: "medical_billing",
    name: "CMS-1500 Health Insurance Claim Form",
    fields: buildFields("form-cms1500", [
      { key: "insured_id", label: "Insured ID number", format: "text", evidence: [{ kind: "document", description: "Front copy of the member insurance card" }] },
      { key: "patient_dob", label: "Patient date of birth", format: "date", evidence: [{ kind: "document", description: "Registration sheet from the encounter" }] },
      { key: "service_date", label: "Date of service", format: "date", evidence: [{ kind: "document", description: "Encounter note stamped by the provider" }] },
      { key: "diagnosis_code", label: "Primary diagnosis (ICD-10)", format: "text", validationRegex: "^[A-Z][0-9]{2}(\\.[0-9]{1,4})?$", evidence: [{ kind: "document", description: "Signed encounter note listing the diagnosis" }] },
      { key: "total_charge", label: "Total charge", format: "currency", evidence: [{ kind: "document", description: "Itemized superbill matching the claim lines" }] },
    ]),
  },
  {
    id: "form-snap-recert", authority: "State SNAP agency", version: "2026-01", category: "benefits",
    name: "SNAP Recertification Worksheet",
    fields: buildFields("form-snap-recert", [
      { key: "household_size", label: "Household size", format: "text", validationRegex: "^(?:[1-9]|1[0-9])$", evidence: [{ kind: "attestation", description: "Enrollee-signed household statement" }] },
      { key: "monthly_income", label: "Monthly earned income", format: "currency", evidence: [{ kind: "document", description: "Last three consecutive pay stubs" }] },
      { key: "residency_attestation", label: "Residency attested", format: "enum", enumValues: ["yes", "no"], evidence: [{ kind: "attestation", description: "Landlord residency affidavit" }] },
      { key: "signature_date", label: "Applicant signature date", format: "date", evidence: [{ kind: "attestation", description: "Signed recertification form, page 4" }] },
    ]),
  },
  {
    id: "form-appeal-cover", authority: "State DOI appeals unit", version: "2026-01", category: "insurance",
    name: "Medical Necessity Appeal Cover Sheet",
    fields: buildFields("form-appeal-cover", [
      { key: "policy_number", label: "Policy number", format: "text", evidence: [{ kind: "document", description: "Denial letter header shows the same policy id" }] },
      { key: "denial_date", label: "Denial letter date", format: "date", evidence: [{ kind: "document", description: "Copy of the original denial letter" }] },
      { key: "denied_service", label: "Denied service", format: "text", evidence: [{ kind: "document", description: "Denial letter, subject line" }] },
      { key: "appeal_reason", label: "Clinical rationale summary", format: "text", evidence: [{ kind: "document", description: "Treating provider's letter of medical necessity" }] },
    ]),
  },
];

const DEFAULT_FORM: FormSpec =
  FORM_SPECS[0] ?? { id: "form-unmapped", authority: "n/a", version: "0", category: "benefits", name: "Unmapped form", fields: [] };

export function getFormSpec(formId: string): FormSpec | undefined {
  return FORM_SPECS.find((f) => f.id === formId);
}

export function getFormSpecForCategory(category: Case["category"]): FormSpec {
  return FORM_SPECS.find((f) => f.category === category) ?? DEFAULT_FORM;
}

/** Template ids still come from lib/data.ts; the matrix is keyed off their category only. */
export function getFormSpecForTemplate(templateId: string): FormSpec {
  const template = TEMPLATES.find((t) => t.id === templateId);
  return getFormSpecForCategory(template?.category ?? DEFAULT_FORM.category);
}

/**
 * In-memory CaseDocument store. Future storage shape (same interface; swap this
 * module for a Postgres adapter):
 *   case_document(id text pk, case_id text fk, form_id text fk,
 *                 filled_fields jsonb, updated_at timestamptz)
 * form_spec / field_spec / evidence_spec mirror FormSpec, FieldSpec, EvidenceSpec.
 * Writes require an analyst session — auth is not wired in the scaffold.
 */
const DOCUMENTS = new Map<string, CaseDocument>();
const docKey = (caseId: string, formId: string) => `${caseId}::${formId}`;
const EMPTY_TIMESTAMP = "1970-01-01T00:00:00.000Z";

export function getCaseDocument(caseId: string, formId: string): CaseDocument {
  return (
    DOCUMENTS.get(docKey(caseId, formId)) ?? {
      caseId,
      formId,
      documentId: `doc-${caseId}-${formId}`,
      filledFields: {},
      updatedAt: EMPTY_TIMESTAMP,
    }
  );
}

export function saveCaseDocument(
  caseId: string,
  formId: string,
  filledFields: Record<string, FilledField>,
): CaseDocument {
  const document: CaseDocument = {
    caseId,
    formId,
    documentId: `doc-${caseId}-${formId}`,
    filledFields,
    updatedAt: new Date().toISOString(),
  };
  DOCUMENTS.set(docKey(caseId, formId), document);
  return document;
}
