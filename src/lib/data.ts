import type { Case, Template } from "./types";

export const CASES: Case[] = [
  {
    id: "case-1042",
    title: "SNAP redetermination — Johnson, M.",
    applicant: "Maya Johnson",
    category: "benefits",
    status: "in_review",
    createdAt: "2026-11-24",
    summary:
      "Enrollee missed the six-month Medicaid/SNAP re-check window. Income documents collected; residency affidavit pending. Analyst must produce a redetermination packet for the county portal.",
    checklist: [
      { label: "Verify identity", done: true },
      { label: "Collect last 3 pay stubs", done: true },
      { label: "Landlord residency affidavit", done: false },
      { label: "Generate redetermination packet", done: false },
      { label: "Submit to county portal", done: false },
    ],
  },
  {
    id: "case-1043",
    title: "Prior auth appeal — Ramirez, D. (policy #88-2091)",
    applicant: "Diego Ramirez",
    category: "insurance",
    status: "gathering_docs",
    createdAt: "2026-11-28",
    summary:
      "Insurer denied physical therapy coverage citing policy exclusion 7.2. Analyst is assembling medical necessity letter, PT notes, and policy citation for the appeal.",
    checklist: [
      { label: "Pull denial letter", done: true },
      { label: "Collect PT session notes", done: false },
      { label: "Draft medical necessity letter", done: false },
      { label: "File appeal with supporting docs", done: false },
    ],
  },
  {
    id: "case-1044",
    title: "Claim resubmission — Nguyen Labs billing run 4471",
    applicant: "Nguyen Laboratories",
    category: "medical_billing",
    status: "determination_sent",
    createdAt: "2026-11-30",
    summary:
      " payer rejected batch over modifier 54 usage. Corrected claims were resubmitted; awaiting remittance advice.",
    checklist: [
      { label: "Identify rejected claims", done: true },
      { label: "Correct modifier codes", done: true },
      { label: "Resubmit batch", done: true },
      { label: "Confirm remittance advice", done: false },
    ],
  },
  {
    id: "case-1045",
    title: "I-485 supporting evidence — Osei, A.",
    applicant: "Ama Osei",
    category: "immigration",
    status: "intake",
    createdAt: "2026-12-01",
    summary:
      "Adjustment of status application needs civil documents, employment verification letter, and a certified English translation of the marriage certificate before filing.",
    checklist: [
      { label: "Confirm civil documents", done: false },
      { label: "Employment verification letter", done: false },
      { label: "Certified translation of marriage cert", done: false },
      { label: "Assemble filing packet", done: false },
    ],
  },
];

export const TEMPLATES: Template[] = [
  {
    id: "tpl-benefits-redetermination",
    name: "Benefits redetermination packet",
    category: "benefits",
    description:
      "Standard cover packet for a six-month re-check: income summary, residency attestation, and determination note for the county portal.",
    body: "REDetermination OF BENEFITS - SUMMARY\n\nApplicant: {{applicant}}\nCase: {{title}}\n\n1. INCOME SUMMARY\n{{evidence}}\n\n2. RESIDENCY ATTESTATION\nApplicant attests to residency at the address of record.\n\n3. ANALYST DETERMINATION\nThe above evidence supports {{outcome}}.",
  },
  {
    id: "tpl-insurance-appeal",
    name: "Medical necessity appeal letter",
    category: "insurance",
    description:
      "Appeal letter template citing denial rationale, clinical evidence, and requested remedy.",
    body: "APPEAL - REQUEST FOR RECONSIDERATION\n\nPolicyholder: {{applicant}}\nRe: {{title}}\n\nDenial rationale: {{denial}}\nClinical evidence: {{evidence}}\n\nRequested remedy: full coverage of the treatment course as medically necessary.",
  },
  {
    id: "tpl-billing-resubmission",
    name: "Corrected claim resubmission note",
    category: "medical_billing",
    description:
      "Covers the rejection reason, code corrections, and resubmission batch reference.",
    body: "CORRECTED CLAIM RESUBMISSION\n\nProvider: {{applicant}}\nRe: {{title}}\n\nOriginal rejection: {{denial}}\nCorrections applied: {{evidence}}\n\nResubmission status: {{outcome}}.",
  },
  {
    id: "tpl-immigration-evidence",
    name: "Supporting evidence index",
    category: "immigration",
    description:
      "Index of civil documents, translations, and employment evidence for a family-based adjustment filing.",
    body: "SUPPORTING EVIDENCE INDEX\n\nApplicant: {{applicant}}\nApplication: {{title}}\n\nTab A: Civil documents\nTab B: Translations and certifications\nTAB C: Employment evidence\n{{evidence}}",
  },
];
