/**
 * Payer-policy / denial repository adapter for DOS-pinned appeal citations.
 *
 * FUTURE STORAGE (replace these fixtures with a DB adapter behind the same exports):
 *   payer_medical_policy(id, payer_id, policy_number, version, effective_from,
 *     effective_to, source_url, fetched_at)
 *   policy_criterion(policy_id, criterion_code, cpt_range, dx_requirements, text)
 *   denial(id, case_id, payer_id, claim_id, date_of_service, carc_rarc, eob_document_id)
 *   appeal_revision(id, denial_id, policy_id_at_dos, citations jsonb, status, author_id, created_at)
 * Revisions are append-only: nothing here mutates or deletes a revision a user has seen,
 * and nothing is ever submitted to a payer. AUTH REQUIRED (not implemented): real reviewer
 * identity, PHI at rest, audit log, and BAA are out of scaffold — see getAnalystSession().
 * Policy PDF ingestion/version diffing needs object storage + a job queue: out of scope.
 */

export type PolicyCriterion = { code: string; cptRange: string; dxRequirements: string; text: string };

export type PayerPolicy = {
  id: string; payerId: string; payerName: string; policyNumber: string; version: string;
  effectiveFrom: string; effectiveTo: string | null; sourceUrl: string; fetchedAt: string;
  criteria: PolicyCriterion[];
};

export type Denial = {
  id: string; caseId: string; payerId: string; claimId: string; dateOfService: string;
  carcRarc: string; eobDocumentId: string; deniedService: string;
};

export type Citation = {
  policyId: string; policyNumber: string; version: string; effectiveFrom: string;
  effectiveTo: string | null; sourceUrl: string; criterionCode: string; text: string;
};

export type AppealRevision = {
  id: string; denialId: string; policyIdAtDos: string; citations: Citation[];
  status: "draft" | "in_review" | "signed_off"; authorId: string; createdAt: string;
};

export const PAYER_POLICIES: PayerPolicy[] = [
  {
    id: "pol-bcbs-med54-v3", payerId: "bcbs-il", payerName: "Blue Cross Blue Shield of Illinois",
    policyNumber: "MED-54", version: "v3", effectiveFrom: "2025-01-01", effectiveTo: "2025-12-31",
    sourceUrl: "https://example-payer.test/policies/MED-54/v3.pdf", fetchedAt: "2026-01-12T00:00:00.000Z",
    criteria: [
      { code: "54.1", cptRange: "99202-99215", dxRequirements: "any", text: "Modifier 54 is billable only for the surgical care component; documentation must separate pre-, intra-, and post-operative work." },
      { code: "54.2", cptRange: "99213", dxRequirements: "any", text: "A same-day E/M with a minor procedure is payable only when a separately identifiable problem is documented." },
    ],
  },
  {
    id: "pol-bcbs-med54-v4", payerId: "bcbs-il", payerName: "Blue Cross Blue Shield of Illinois",
    policyNumber: "MED-54", version: "v4", effectiveFrom: "2026-01-01", effectiveTo: null,
    sourceUrl: "https://example-payer.test/policies/MED-54/v4.pdf", fetchedAt: "2026-02-03T00:00:00.000Z",
    criteria: [
      { code: "54.1", cptRange: "99202-99215", dxRequirements: "any", text: "Modifier 54 requires an operative report plus a distinct E/M note; the global surgical package is carved out." },
    ],
  },
];

export const DENIALS: Denial[] = [
  {
    id: "den-4471-01", caseId: "case-1044", payerId: "bcbs-il", claimId: "CLM-4471-A",
    dateOfService: "2025-08-14", carcRarc: "CO-16 / M127", eobDocumentId: "eob-4471-01",
    deniedService: "CPT 99213-25 with 20610-54",
  },
  {
    id: "den-4471-02", caseId: "case-1044", payerId: "bcbs-il", claimId: "CLM-4471-B",
    dateOfService: "2026-03-02", carcRarc: "CO-4 / N56", eobDocumentId: "eob-4471-02",
    deniedService: "CPT 99214-25 with 20610-54",
  },
];

/** The single version whose [effectiveFrom, effectiveTo] range contains the DOS. */
export function getPayerPoliciesAt(payerId: string, dos: string): PayerPolicy[] {
  return PAYER_POLICIES.filter(
    (p) => p.payerId === payerId && p.effectiveFrom <= dos && (p.effectiveTo === null || dos <= p.effectiveTo),
  ).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
}

export function getDenial(id: string): Denial | null {
  return DENIALS.find((d) => d.id === id) ?? null;
}

export function getDenialsForCase(caseId: string): Denial[] {
  return DENIALS.filter((d) => d.caseId === caseId);
}

export function assembleCitations(denial: Denial, policy: PayerPolicy): Citation[] {
  return policy.criteria.map((c) => ({
    policyId: policy.id, policyNumber: policy.policyNumber, version: policy.version,
    effectiveFrom: policy.effectiveFrom, effectiveTo: policy.effectiveTo,
    sourceUrl: policy.sourceUrl, criterionCode: c.code, text: c.text,
  }));
}

const REVISIONS = new Map<string, AppealRevision[]>();
let revisionSeq = 0;

export function getAppealRevisions(denialId: string): AppealRevision[] {
  return REVISIONS.get(denialId) ?? [];
}

/** Append-only: each call mints a new revision; nothing shown to a user is overwritten. */
export function appendAppealRevision(input: {
  denialId: string;
  policyIdAtDos: string;
  citations: Citation[];
  status?: AppealRevision["status"];
  authorId?: string;
}): AppealRevision {
  const denial = getDenial(input.denialId);
  if (!denial) throw new Error(`Unknown denial: ${input.denialId}`);
  const policy = getPayerPoliciesAt(denial.payerId, denial.dateOfService).find(
    (p) => p.id === input.policyIdAtDos,
  );
  if (!policy) throw new Error(`Policy ${input.policyIdAtDos} not in effect on ${denial.dateOfService}`);
  revisionSeq += 1;
  const revision: AppealRevision = {
    id: `rev-${String(revisionSeq).padStart(4, "0")}`,
    denialId: denial.id,
    policyIdAtDos: policy.id,
    citations: input.citations,
    status: input.status ?? "draft",
    authorId: input.authorId ?? getAnalystSession().analystId,
    createdAt: new Date().toISOString(),
  };
  REVISIONS.set(denial.id, [...getAppealRevisions(denial.id), revision]);
  return revision;
}

/** AUTH REQUIRED: fake session until a real identity provider + audit log land. */
export function getAnalystSession(): { analystId: string; orgName: string; role: "appeal_writer" } {
  return { analystId: "analyst-fixture-01", orgName: "Northside Billing Advocates", role: "appeal_writer" };
}
