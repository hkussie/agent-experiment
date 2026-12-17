export type PreflightSeverity = "high" | "medium" | "low";
export type PreflightStatus = "open" | "resolved" | "dismissed";

export type FormField = {
  fieldId: string;
  label: string;
};

export type FormTemplate = {
  formId: string;
  name: string;
  edition: string;
  fields: FormField[];
};

export type FieldValue = {
  packetId: string;
  formId: string;
  fieldId: string;
  value: string;
  sourcePage: number;
};

export type Conflict = {
  id: string;
  packetId: string;
  ruleId: string;
  severity: PreflightSeverity;
  status: PreflightStatus;
  summary: string;
  detail: string;
  fieldIds: string[];
};

export type Packet = {
  id: string;
  caseId: string;
  formIds: string[];
};

export const FORM_TEMPLATES: FormTemplate[] = [
  {
    formId: "I-129",
    name: "I-129 Petition for a Nonimmigrant Worker",
    edition: "01/01/25",
    fields: [
      { fieldId: "beneficiaryName", label: "Beneficiary full name" },
      { fieldId: "dob", label: "Beneficiary date of birth" },
      { fieldId: "employerName", label: "Petitioner / employer name" },
      { fieldId: "socCode", label: "SOC code" },
      { fieldId: "wage", label: "Offered wage" },
    ],
  },
  {
    formId: "I-140",
    name: "I-140 Immigrant Petition for Alien Worker",
    edition: "04/01/24",
    fields: [
      { fieldId: "beneficiaryName", label: "Beneficiary full name" },
      { fieldId: "dob", label: "Beneficiary date of birth" },
      { fieldId: "employerName", label: "Petitioner / employer name" },
      { fieldId: "socCode", label: "SOC code" },
      { fieldId: "priorityDate", label: "Priority date" },
    ],
  },
  {
    formId: "G-28",
    name: "G-28 Notice of Entry of Appearance as Attorney",
    edition: "10/01/24",
    fields: [
      { fieldId: "attorneyName", label: "Attorney name" },
      { fieldId: "clientName", label: "Client full name" },
      { fieldId: "firmName", label: "Law firm name" },
    ],
  },
  {
    formId: "I-485",
    name: "I-485 Application to Register Permanent Residence",
    edition: "02/10/25",
    fields: [
      { fieldId: "applicantName", label: "Applicant full name" },
      { fieldId: "dob", label: "Applicant date of birth" },
      { fieldId: "address", label: "Physical address" },
    ],
  },
  {
    formId: "I-864",
    name: "I-864 Affidavit of Support",
    edition: "11/01/24",
    fields: [
      { fieldId: "sponsorName", label: "Sponsor full name" },
      { fieldId: "householdSize", label: "Household size" },
      { fieldId: "income", label: "Current annual income" },
    ],
  },
  {
    formId: "I-765",
    name: "I-765 Application for Employment Authorization",
    edition: "08/05/24",
    fields: [
      { fieldId: "familyName", label: "Family name" },
      { fieldId: "givenName", label: "Given name" },
      { fieldId: "address", label: "Mailing address" },
    ],
  },
];

export const PACKETS: Packet[] = [
  { id: "pk-001", caseId: "case-001", formIds: ["I-129", "I-140", "G-28"] },
  { id: "pk-002", caseId: "case-002", formIds: ["I-485", "I-864", "I-765"] },
];

export const FIELD_VALUES: FieldValue[] = [
  // pk-001
  { packetId: "pk-001", formId: "I-129", fieldId: "beneficiaryName", value: "María Fernanda Rojas", sourcePage: 2 },
  { packetId: "pk-001", formId: "I-140", fieldId: "beneficiaryName", value: "Maria Fernanda Rojas", sourcePage: 3 },
  { packetId: "pk-001", formId: "G-28", fieldId: "clientName", value: "María Fernanda Rojas", sourcePage: 1 },
  { packetId: "pk-001", formId: "I-129", fieldId: "dob", value: "1989-04-12", sourcePage: 2 },
  { packetId: "pk-001", formId: "I-140", fieldId: "dob", value: "1989-04-21", sourcePage: 3 },
  { packetId: "pk-001", formId: "I-129", fieldId: "employerName", value: "Northwind Analytics LLC", sourcePage: 3 },
  { packetId: "pk-001", formId: "I-140", fieldId: "employerName", value: "Northwind Analytics, LLC", sourcePage: 4 },
  { packetId: "pk-001", formId: "I-129", fieldId: "socCode", value: "15-2051", sourcePage: 4 },
  { packetId: "pk-001", formId: "I-140", fieldId: "socCode", value: "15-2051", sourcePage: 4 },
  { packetId: "pk-001", formId: "G-28", fieldId: "attorneyName", value: "Priya Raman", sourcePage: 1 },

  // pk-002
  { packetId: "pk-002", formId: "I-485", fieldId: "applicantName", value: "Daniel O. Okafor", sourcePage: 1 },
  { packetId: "pk-002", formId: "I-485", fieldId: "dob", value: "1991-09-03", sourcePage: 1 },
  { packetId: "pk-002", formId: "I-864", fieldId: "sponsorName", value: "Daniel Okafor", sourcePage: 2 },
  { packetId: "pk-002", formId: "I-864", fieldId: "householdSize", value: "4", sourcePage: 2 },
  { packetId: "pk-002", formId: "I-864", fieldId: "income", value: "38,000", sourcePage: 3 },
  { packetId: "pk-002", formId: "I-765", fieldId: "familyName", value: "Okafor", sourcePage: 1 },
  { packetId: "pk-002", formId: "I-765", fieldId: "givenName", value: "Daniel", sourcePage: 1 },
];

export const CONFLICTS: Conflict[] = [
  {
    id: "c-001",
    packetId: "pk-001",
    ruleId: "NAME_MISMATCH",
    severity: "high",
    status: "open",
    summary: "Beneficiary name differs between I-129 and I-140",
    detail:
      "I-129 records the accented spelling \"María Fernanda Rojas\" while I-140 drops the accent. Confirm which spelling matches the passport before submission.",
    fieldIds: ["beneficiaryName", "beneficiaryName"],
  },
  {
    id: "c-002",
    packetId: "pk-001",
    ruleId: "DOB_MISMATCH",
    severity: "high",
    status: "open",
    summary: "Date of birth disagrees across petitions",
    detail:
      "I-129 lists 1989-04-12 and I-140 lists 1989-04-21. One of the two entries is a transcription error.",
    fieldIds: ["dob", "dob"],
  },
  {
    id: "c-003",
    packetId: "pk-001",
    ruleId: "EMPLOYER_NAME_NORMALIZED",
    severity: "low",
    status: "dismissed",
    summary: "Employer name differs only by punctuation",
    detail:
      "\"Northwind Analytics LLC\" vs \"Northwind Analytics, LLC\" — the strings normalize to the same employer, so this flag was dismissed by a reviewer.",
    fieldIds: ["employerName", "employerName"],
  },
  {
    id: "c-004",
    packetId: "pk-002",
    ruleId: "INCOME_THRESHOLD",
    severity: "medium",
    status: "open",
    summary: "Sponsor income may fall below the household guideline",
    detail:
      "I-864 reports 38,000 for a household of 4. Verify against the current poverty guideline table and request a joint sponsor if needed.",
    fieldIds: ["income", "householdSize"],
  },
  {
    id: "c-005",
    packetId: "pk-002",
    ruleId: "NAME_VARIANT",
    severity: "medium",
    status: "resolved",
    summary: "Middle initial present on I-485 but absent on I-864",
    detail:
      "I-485 shows \"Daniel O. Okafor\" while I-864 shows \"Daniel Okafor\". Reviewer confirmed the middle initial is optional on the affidavit.",
    fieldIds: ["applicantName", "sponsorName"],
  },
];
