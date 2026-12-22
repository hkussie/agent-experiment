import { CASES } from "@/lib/data";

export type Denial = {
  id: string;
  caseId?: string;
  payer: string;
  claimNumber: string;
  serviceDate: string;
  carcCode: string;
  rarcCode: string;
  deniedAmountCents: number;
  denialText: string;
};

export type AppealCitation = {
  clauseId: string;
  label: string;
  quote: string;
};

export type AppealDraft = {
  headline: string;
  body: string;
  confidence: "draft" | "review_recommended";
  generatedAt: string;
  citations: AppealCitation[];
};

type Clause = AppealCitation & { reason: string };

const CARC_CLAUSES: Record<string, Clause> = {
  "197": {
    clauseId: "auth-exception",
    label: "Prior authorization policy",
    reason: "Authorization absent for the billed service",
    quote:
      "Services listed as requiring prior authorization must be authorized before the date of service unless the service was rendered as an emergency or the plan failed to respond to a timely authorization request.",
  },
  "16": {
    clauseId: "clean-claim",
    label: "Clean claim requirements",
    reason: "Claim lacks information or has a submission or billing error",
    quote:
      "A claim must include every data element required for adjudication; incomplete claims are returned for correction rather than denied on medical necessity.",
  },
  "50": {
    clauseId: "medical-necessity",
    label: "Medical necessity standard",
    reason: "Service is not deemed a medical necessity",
    quote:
      "Coverage is determined by the medical necessity criteria in effect on the date of service, documented in the contemporaneous clinical record.",
  },
  "204": {
    clauseId: "benefit-exclusion",
    label: "Benefit exclusion review",
    reason: "Service not covered under the plan",
    quote:
      "An exclusion applies only to the specific services named in the plan document; where the documentation supports a covered service, the claim is payable.",
  },
};

const RARC_CLAUSES: Record<string, Clause> = {
  N130: {
    clauseId: "documentation-request",
    label: "Documentation requests",
    reason: "Additional documentation was requested",
    quote:
      "A request for additional documentation must identify the missing elements and allow a reasonable response window before a claim is finalized as denied.",
  },
  M127: {
    clauseId: "missing-documentation",
    label: "Missing documentation",
    reason: "Supporting documentation was not received",
    quote:
      "Where the record shows the documentation was submitted, the claim must be re-adjudicated on the merits rather than denied for missing information.",
  },
};

const FALLBACK_CLAUSE: Clause = {
  clauseId: "appeal-rights",
  label: "Appeal and review rights",
  reason: "Adverse benefit determination",
  quote:
    "A claimant is entitled to a full and fair review of an adverse benefit determination, including access to the documents relied upon and a written explanation of the decision.",
};

function clauseFor(denial: Denial): Clause {
  return CARC_CLAUSES[denial.carcCode] ?? FALLBACK_CLAUSE;
}

function formatCents(cents: number): string {
  return (cents / 100).toFixed(2);
}

function linkedCaseId(index: number): string | undefined {
  if (CASES.length === 0) return undefined;
  return CASES[index % CASES.length].id;
}

export const DENIALS: Denial[] = [
  {
    id: "DEN-1042",
    caseId: linkedCaseId(0),
    payer: "Meridian Health Plan",
    claimNumber: "CLM-88213",
    serviceDate: "2025-03-14",
    carcCode: "197",
    rarcCode: "N130",
    deniedAmountCents: 148000,
    denialText:
      "Claim CLM-88213, date of service 2025-03-14, CPT 72148. CARC 197: authorization absent for the billed service. RARC N130: additional documentation requested. Denied amount $1,480.00.",
  },
  {
    id: "DEN-1043",
    caseId: linkedCaseId(1),
    payer: "Northwind Assurance",
    claimNumber: "CLM-90351",
    serviceDate: "2025-04-02",
    carcCode: "16",
    rarcCode: "M127",
    deniedAmountCents: 92500,
    denialText:
      "Claim CLM-90351, date of service 2025-04-02, CPT 99214. CARC 16: claim lacks information or has a submission or billing error. RARC M127: missing documentation. Denied amount $925.00.",
  },
  {
    id: "DEN-1044",
    caseId: linkedCaseId(2),
    payer: "Cascade Benefits Trust",
    claimNumber: "CLM-91877",
    serviceDate: "2025-04-21",
    carcCode: "50",
    rarcCode: "N362",
    deniedAmountCents: 231500,
    denialText:
      "Claim CLM-91877, date of service 2025-04-21, CPT 27447. CARC 50: service is not deemed a medical necessity. RARC N362: service not covered under the plan. Denied amount $2,315.00.",
  },
];

export function listDenialIds(): string[] {
  return DENIALS.map((denial) => denial.id);
}

export function getDenial(id: string): Denial | undefined {
  return DENIALS.find((denial) => denial.id === id);
}

export async function draftAppeal(denial: Denial, pastedText: string): Promise<AppealDraft> {
  const text = pastedText.trim();
  if (text.length === 0) {
    throw new Error("Denial text is required to draft an appeal.");
  }

  const clause = clauseFor(denial);
  const citations: AppealCitation[] = [
    { clauseId: clause.clauseId, label: clause.label, quote: clause.quote },
  ];

  const rarcClause = RARC_CLAUSES[denial.rarcCode];
  if (rarcClause && rarcClause.clauseId !== clause.clauseId) {
    citations.push({
      clauseId: rarcClause.clauseId,
      label: rarcClause.label,
      quote: rarcClause.quote,
    });
  }

  const edited = text !== denial.denialText.trim();
  const confidence: AppealDraft["confidence"] =
    edited || !CARC_CLAUSES[denial.carcCode] ? "review_recommended" : "draft";

  const headline = `Appeal of CARC ${denial.carcCode} denial on claim ${denial.claimNumber}`;

  const body = [
    `To: ${denial.payer} — Appeals Department`,
    `Re: Claim ${denial.claimNumber} · denial ${denial.id} · date of service ${denial.serviceDate}`,
    "",
    "Summary of the decision under appeal",
    `The plan denied this claim with CARC ${denial.carcCode} and RARC ${denial.rarcCode}, citing "${clause.reason}", for a denied amount of $${formatCents(denial.deniedAmountCents)}.`,
    "",
    "Denial text under review",
    text,
    "",
    "Basis for appeal",
    `${clause.label}: ${clause.quote}`,
    rarcClause
      ? `${rarcClause.label}: ${rarcClause.quote}`
      : "The denial does not identify a policy provision that supports the determination.",
    "",
    "Supporting record",
    "The claim was submitted with the documentation that supports the service rendered, and the clinical record establishes that the service was reasonable and necessary for the member's condition.",
    "",
    "Requested action",
    `Reverse the denial, reprocess claim ${denial.claimNumber}, and pay $${formatCents(denial.deniedAmountCents)} plus any applicable interest. If the plan upholds the denial, provide the specific plan language relied upon and the documents considered.`,
    "",
    "This draft is a proposal for review by a certified coder before any submission to a payer portal.",
  ].join("\n");

  return {
    headline,
    body,
    confidence,
    generatedAt: new Date().toISOString(),
    citations,
  };
}
