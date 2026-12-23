import type { Case, Template } from "./types";

// Persistence boundary: CASES, TEMPLATES and SOURCES are the only seed arrays.
// Future storage: Postgres `cases`, `templates` and `sources(id, doc_type, issuer,
// effective_date, body)` swapped in behind these same exports. Citations are stored as
// sourceId references, never copied text: `draft_citations(draft_id, block_idx,
// source_id, span_start, span_end, reviewer_id)`.
export type SourceDocType = "policy" | "letter" | "clinical" | "regulation";

export type Source = {
  id: string;
  docType: SourceDocType;
  issuer: string;
  effectiveDate: string;
  text: string;
};

export const CASES: Case[] = [
  {
    id: "case-1042", title: "SNAP redetermination — Johnson, M.", applicant: "Maya Johnson",
    category: "benefits", status: "in_review", createdAt: "2026-11-24",
    summary: "Enrollee missed the six-month Medicaid/SNAP re-check window. Income documents collected; residency affidavit pending. Analyst must produce a redetermination packet for the county portal.",
    checklist: [
      { label: "Verify identity", done: true }, { label: "Collect last 3 pay stubs", done: true },
      { label: "Landlord residency affidavit", done: false }, { label: "Generate redetermination packet", done: false },
      { label: "Submit to county portal", done: false },
    ],
  },
  {
    id: "case-1043", title: "Prior auth appeal — Ramirez, D. (policy #88-2091)", applicant: "Diego Ramirez",
    category: "insurance", status: "gathering_docs", createdAt: "2026-11-28",
    summary: "Insurer denied physical therapy coverage citing policy exclusion 7.2. Analyst is assembling medical necessity letter, PT notes, and policy citation for the appeal.",
    checklist: [
      { label: "Pull denial letter", done: true }, { label: "Collect PT session notes", done: false },
      { label: "Draft medical necessity letter", done: false }, { label: "File appeal with supporting docs", done: false },
    ],
  },
  {
    id: "case-1044", title: "Claim resubmission — Nguyen Labs billing run 4471", applicant: "Nguyen Laboratories",
    category: "medical_billing", status: "determination_sent", createdAt: "2026-11-30",
    summary: "Payer rejected batch over modifier 54 usage. Corrected claims were resubmitted; awaiting remittance advice.",
    checklist: [
      { label: "Identify rejected claims", done: true }, { label: "Correct modifier codes", done: true },
      { label: "Resubmit batch", done: true }, { label: "Confirm remittance advice", done: false },
    ],
  },
  {
    id: "case-1045", title: "I-485 supporting evidence — Osei, A.", applicant: "Ama Osei",
    category: "immigration", status: "intake", createdAt: "2026-12-01",
    summary: "Adjustment of status application needs civil documents, employment verification letter, and a certified English translation of the marriage certificate before filing.",
    checklist: [
      { label: "Confirm civil documents", done: false }, { label: "Employment verification letter", done: false },
      { label: "Certified translation of marriage cert", done: false }, { label: "Assemble filing packet", done: false },
    ],
  },
];

export const TEMPLATES: Template[] = [
  {
    id: "tpl-benefits-redetermination", name: "Benefits redetermination packet", category: "benefits",
    description: "Standard cover packet for a six-month re-check: income summary, residency attestation, and determination note for the county portal.",
    body: "REDETERMINATION OF BENEFITS - SUMMARY\n\nApplicant: {{applicant}}\nCase: {{title}}\n\n1. INCOME SUMMARY\n{{evidence}}\n\n2. RESIDENCY ATTESTATION\nApplicant attests to residency at the address of record.\n\n3. ANALYST DETERMINATION\nThe above evidence supports {{outcome}}.",
  },
  {
    id: "tpl-insurance-appeal", name: "Medical necessity appeal letter", category: "insurance",
    description: "Appeal letter template citing denial rationale, clinical evidence, and requested remedy.",
    body: "APPEAL - REQUEST FOR RECONSIDERATION\n\nPolicyholder: {{applicant}}\nRe: {{title}}\n\nDenial rationale: {{denial}}\nClinical evidence: {{evidence}}\n\nRequested remedy: full coverage of the treatment course as medically necessary.",
  },
  {
    id: "tpl-billing-resubmission", name: "Corrected claim resubmission note", category: "medical_billing",
    description: "Covers the rejection reason, code corrections, and resubmission batch reference.",
    body: "CORRECTED CLAIM RESUBMISSION\n\nProvider: {{applicant}}\nRe: {{title}}\n\nOriginal rejection: {{denial}}\nCorrections applied: {{evidence}}\n\nResubmission status: {{outcome}}.",
  },
  {
    id: "tpl-immigration-evidence", name: "Supporting evidence index", category: "immigration",
    description: "Index of civil documents, translations, and employment evidence for a family-based adjustment filing.",
    body: "SUPPORTING EVIDENCE INDEX\n\nApplicant: {{applicant}}\nApplication: {{title}}\n\nTab A: Civil documents\nTab B: Translations and certifications\nTab C: Employment evidence\n{{evidence}}",
  },
];

// MVP corpus: 20 hand-seeded documents. Real grounding (chunk + embed, pgvector) lands
// behind src/app/api/sources/ingest/** later; ids below stay stable either way.
export const SOURCES: Source[] = [
  { id: "src-fns-001", docType: "policy", issuer: "USDA FNS", effectiveDate: "2025-10-01", text: "SNAP households must complete a periodic re-check every six months; the state agency must act before the certification period lapses." },
  { id: "src-fns-002", docType: "regulation", issuer: "7 CFR 273.14", effectiveDate: "2025-10-01", text: "The state agency must provide a written determination within 30 days of a completed periodic report." },
  { id: "src-fns-003", docType: "letter", issuer: "County SNAP office", effectiveDate: "2026-11-18", text: "Notice of missed re-check window issued 2026-11-18; response is due within 10 calendar days." },
  { id: "src-fns-004", docType: "clinical", issuer: "Maya Johnson", effectiveDate: "2026-11-20", text: "Pay stubs for September and October 2026 show gross wages below the 130% income limit." },
  { id: "src-fns-005", docType: "policy", issuer: "County SNAP office", effectiveDate: "2026-01-01", text: "Residency may be attested by a landlord affidavit when a written lease is unavailable." },
  { id: "src-ins-001", docType: "letter", issuer: "Northline Mutual", effectiveDate: "2026-11-12", text: "Denial cites policy exclusion 7.2, excluding therapy absent documented functional improvement." },
  { id: "src-ins-002", docType: "policy", issuer: "Northline Mutual", effectiveDate: "2026-01-01", text: "Policy 7.2 excludes treatment not supported by objective clinical evidence of functional gain." },
  { id: "src-ins-003", docType: "clinical", issuer: "Diego Ramirez", effectiveDate: "2026-11-20", text: "Physical therapy notes document a 15-degree improvement in shoulder flexion across eight sessions." },
  { id: "src-ins-004", docType: "regulation", issuer: "State Insurance Code 4.12", effectiveDate: "2025-07-01", text: "Insurers must reconsider a denial when objective clinical evidence of improvement is submitted." },
  { id: "src-ins-005", docType: "policy", issuer: "Northline Mutual", effectiveDate: "2026-01-01", text: "Appeals must be filed within 60 days of the date on the denial letter." },
  { id: "src-cms-001", docType: "regulation", issuer: "CMS NCCI", effectiveDate: "2025-10-01", text: "Modifier 54 is valid only when the physician performed surgical care and another provider performed follow-up care." },
  { id: "src-cms-002", docType: "policy", issuer: "CMS Medicare Claims", effectiveDate: "2025-10-01", text: "Corrected claims must be filed on a new CMS-1500 with frequency code 7." },
  { id: "src-cms-003", docType: "letter", issuer: "Payer clearinghouse", effectiveDate: "2026-11-29", text: "Batch 4471 rejected 214 lines citing modifier 54 conflicts against the operative report." },
  { id: "src-cms-004", docType: "clinical", issuer: "Nguyen Laboratories", effectiveDate: "2026-11-30", text: "Line-level review confirmed only 38 lines required modifier 54 correction." },
  { id: "src-cms-005", docType: "regulation", issuer: "CMS NCCI", effectiveDate: "2025-10-01", text: "Resubmission of corrected lines resets the timely filing clock to the resubmission date." },
  { id: "src-uscis-001", docType: "regulation", issuer: "8 CFR 245.2", effectiveDate: "2025-04-01", text: "An I-485 filing must include civil documents for each family member listed on the application." },
  { id: "src-uscis-002", docType: "policy", issuer: "USCIS", effectiveDate: "2025-06-01", text: "Non-English documents require a complete certified English translation with translator certification." },
  { id: "src-uscis-003", docType: "letter", issuer: "Ama Osei employer", effectiveDate: "2026-11-25", text: "Employment verification letter confirms full-time status since March 2023." },
  { id: "src-uscis-004", docType: "policy", issuer: "USCIS", effectiveDate: "2025-06-01", text: "The evidence index must tab each exhibit to match the order of the application attachments." },
  { id: "src-uscis-005", docType: "regulation", issuer: "8 CFR 103.2", effectiveDate: "2025-04-01", text: "Translations must be certified complete and accurate by a competent translator." },
];

// Category -> sourceId references. No source text is duplicated outside SOURCES.
export const CATEGORY_SOURCE_IDS: Record<Case["category"], string[]> = {
  benefits: ["src-fns-001", "src-fns-002", "src-fns-003", "src-fns-004", "src-fns-005"],
  insurance: ["src-ins-001", "src-ins-002", "src-ins-003", "src-ins-004", "src-ins-005"],
  medical_billing: ["src-cms-001", "src-cms-002", "src-cms-003", "src-cms-004", "src-cms-005"],
  immigration: ["src-uscis-001", "src-uscis-002", "src-uscis-003", "src-uscis-004", "src-uscis-005"],
};

export function getSource(id: string): Source | undefined {
  return SOURCES.find((s) => s.id === id);
}
