import { CASES } from "./data";
import type { Case } from "./types";

export type Severity = "high" | "medium" | "low";
export type FlagStatus = "open" | "accepted" | "dismissed";
export type FlagDecision = Exclude<FlagStatus, "open">;

/**
 * Storage contract (swap for a DB adapter behind these exports; CASES stays in lib/data.ts):
 *   payer_policies(id pk, payer_id, payer_name, doc_type, effective_from, source_url, version, raw_text)
 *   policy_changes(id pk, policy_id fk, from_version, to_version, field_path, old_value, new_value, detected_at, confidence)
 *   claim_risk_flags(id pk, case_id fk->cases, policy_change_id fk, severity, rationale, status, decided_by, decided_at)
 * Matching runs server-side only — no client computes risk. Ingestion lands in POST /api/policies/ingest.
 */
export type PayerPolicy = {
  id: string;
  payerId: string;
  payerName: string;
  docType: "bulletin" | "policy" | "fee_schedule";
  effectiveFrom: string;
  sourceUrl: string;
  version: number;
  rawText: string;
};

export type PolicyChange = {
  id: string;
  policyId: string;
  fromVersion: number;
  toVersion: number;
  fieldPath: string;
  oldValue: string;
  newValue: string;
  detectedAt: string;
  confidence: number;
};

export type ClaimRiskFlag = {
  id: string;
  caseId: string;
  policyChangeId: string;
  severity: Severity;
  rationale: string;
  status: FlagStatus;
  decidedBy?: string;
  decidedAt?: string;
};

export const PAYER_POLICIES: PayerPolicy[] = [
  { id: "pol-bcbs-pt", payerId: "bcbs", payerName: "Blue Cross Blue Shield", docType: "policy", effectiveFrom: "2026-12-01", sourceUrl: "https://provider.bcbs.example/policies/pt-2026", version: 3, rawText: "Physical therapy: prior authorization required after 6 visits." },
  { id: "pol-uhc-mod", payerId: "uhc", payerName: "UnitedHealthcare", docType: "bulletin", effectiveFrom: "2026-11-28", sourceUrl: "https://provider.uhc.example/bulletins/mod-54", version: 2, rawText: "Modifier 54 reimbursement discontinued for surgical assistant claims." },
  { id: "pol-state-snap", payerId: "state", payerName: "State Medicaid/SNAP Agency", docType: "bulletin", effectiveFrom: "2026-11-24", sourceUrl: "https://hhs.state.example/bulletins/snap-verify", version: 5, rawText: "SNAP income verification requires last 3 pay stubs plus landlord residency affidavit." },
  { id: "pol-uscis-i485", payerId: "uscis", payerName: "USCIS", docType: "policy", effectiveFrom: "2026-11-30", sourceUrl: "https://uscis.example/policies/i-485-evidence", version: 4, rawText: "I-485 filings require certified English translation of civil documents and employment verification." },
];

export const POLICY_CHANGES: PolicyChange[] = [
  { id: "chg-bcbs-pt", policyId: "pol-bcbs-pt", fromVersion: 2, toVersion: 3, fieldPath: "prior_authorization.physical_therapy_visits", oldValue: "unlimited with annual review", newValue: "prior authorization required after 6 physical therapy visits", detectedAt: "2026-12-01T09:12:00Z", confidence: 0.92 },
  { id: "chg-uhc-mod", policyId: "pol-uhc-mod", fromVersion: 1, toVersion: 2, fieldPath: "claims.modifier_54", oldValue: "modifier 54 reimbursed", newValue: "modifier 54 no longer reimbursed for surgical assistant claims; corrected claim resubmission must include remittance reference", detectedAt: "2026-11-28T14:40:00Z", confidence: 0.88 },
  { id: "chg-state-snap", policyId: "pol-state-snap", fromVersion: 4, toVersion: 5, fieldPath: "snap.income_verification", oldValue: "self-attested income", newValue: "SNAP income verification requires last 3 pay stubs and landlord residency affidavit", detectedAt: "2026-11-24T11:05:00Z", confidence: 0.95 },
  { id: "chg-uscis-i485", policyId: "pol-uscis-i485", fromVersion: 3, toVersion: 4, fieldPath: "i_485.civil_documents", oldValue: "copies accepted", newValue: "I-485 requires certified English translation of civil documents and employment verification letter", detectedAt: "2026-11-30T08:30:00Z", confidence: 0.81 },
];

const STOPWORDS = new Set(["case", "cases", "claim", "claims", "document", "documents", "policy", "policies", "review", "evidence", "required", "requires", "include", "includes", "their", "after", "before", "from", "that", "this", "with", "will", "must", "have", "been", "more", "than", "over", "each", "also", "which", "changes", "changed", "update", "updated"]);

function keywordSet(text: string): Set<string> {
  return new Set(
    text.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length >= 4 && !STOPWORDS.has(w)),
  );
}

export function policyById(id: string): PayerPolicy | undefined {
  return PAYER_POLICIES.find((p) => p.id === id);
}

export function computeRiskFlags(c: Case): ClaimRiskFlag[] {
  const haystack = keywordSet([c.title, c.summary, ...c.checklist.map((i) => i.label)].join(" "));
  const flags: ClaimRiskFlag[] = [];
  for (const change of POLICY_CHANGES) {
    const hits = [...keywordSet(`${change.fieldPath} ${change.newValue}`)].filter((w) => haystack.has(w));
    if (hits.length === 0) continue;
    const payer = policyById(change.policyId)?.payerName ?? "Payer";
    flags.push({
      id: `flag-${c.id}-${change.id}`,
      caseId: c.id,
      policyChangeId: change.id,
      severity: hits.length >= 3 ? "high" : hits.length === 2 ? "medium" : "low",
      rationale: `${payer} changed ${change.fieldPath} (v${change.fromVersion}→v${change.toVersion}): "${change.newValue}". Matches this case on ${hits.slice(0, 3).join(", ")}.`,
      status: "open",
    });
  }
  return flags;
}

export type AnalystSession = { id: string; name: string; role: "biller" | "reviewer" };

/** Fake session helper. Real auth (SSO + role checks on flag decisions) is required before payer or PHI data lands. */
export function requireSession(): AnalystSession {
  return { id: "user-demo-biller", name: "Demo Biller", role: "biller" };
}

// In-memory decisions; maps to an UPDATE on claim_risk_flags(status, decided_by, decided_at). Resets on restart.
const decisions = new Map<
  string,
  { status: FlagDecision; decidedBy: string; decidedAt: string }
>();

export type RiskFlagQuery = { caseId?: string; status?: FlagStatus };

/**
 * Reads flags across cases (optionally scoped by case and/or status), layering any
 * recorded human decisions on top of the computed proposals.
 */
export function getRiskFlags(opts: RiskFlagQuery = {}): ClaimRiskFlag[] {
  const flags: ClaimRiskFlag[] = [];
  for (const c of CASES) {
    if (opts.caseId && c.id !== opts.caseId) continue;
    for (const flag of computeRiskFlags(c)) {
      const decision = decisions.get(flag.id);
      flags.push(
        decision
          ? {
              ...flag,
              status: decision.status,
              decidedBy: decision.decidedBy,
              decidedAt: decision.decidedAt,
            }
          : flag,
      );
    }
  }
  return opts.status ? flags.filter((f) => f.status === opts.status) : flags;
}

export function decideRiskFlag(
  id: string,
  status: FlagDecision,
  session: AnalystSession,
): ClaimRiskFlag | undefined {
  decisions.set(id, {
    status,
    decidedBy: session.name,
    decidedAt: new Date().toISOString(),
  });
  return getRiskFlags().find((f) => f.id === id);
}
