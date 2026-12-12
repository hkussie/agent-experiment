import { CASES } from "./data";
import type { Case } from "./types";

/**
 * Persistence boundary for the denial-appeal workbench. Future Postgres shape
 * (same adapter that backs CASES/TEMPLATES; swap is mechanical):
 *   Denial(id, case_id, payer_id, carc_code, rarc_code, billed_cents, denied_cents, received_at)
 *   DenialLine(denial_id, cpt, units, reason)
 *   PayerPolicy(id, payer_id, version, effective_from, source_url, body_text)  -- versioned rows
 *   AppealDraft(id, denial_id, revision, status, model, prompt_version, body)
 *   AppealClaim(draft_id, sentence_span, claim_text)
 *   ReviewAction(draft_id, actor_id, action, at)  -- append-only audit log, written on view/export/approve
 * Out of scaffold (filed as required changes): 835/PDF EOB ingestion (paste-text path only),
 * embeddings + vector index and a background policy-ingestion queue (keyword scoring stubbed
 * below), real auth/BAA storage (see lib/session.ts). Nothing here transmits to a payer.
 */

export type DenialGuidance = "deniable" | "resubmit" | "informational";

export type DenialLine = { cpt: string; units: number; reason: string };

export type Denial = {
  id: string;
  caseId: Case["id"];
  payerId: string;
  payerName: string;
  carcCode: string;
  rarcCode: string | null;
  billedCents: number;
  deniedCents: number;
  receivedAt: string;
  lines: DenialLine[];
};

export type PayerPolicy = {
  id: string;
  payerId: string;
  version: number;
  effectiveFrom: string;
  sourceUrl: string;
  bodyText: string;
};

export type AppealDraft = {
  id: string;
  denialId: string;
  revision: number;
  status: "draft" | "approved";
  model: string;
  promptVersion: string;
  body: string;
  createdAt: string;
};

export type PolicyMatch = { policy: PayerPolicy; score: number; matched: string[] };

export const CARC_LABELS: Record<string, { label: string; guidance: DenialGuidance }> = {
  "16": { label: "Claim lacks information or has a submission/billing error", guidance: "resubmit" },
  "50": { label: "Not deemed a medical necessity by the payer", guidance: "deniable" },
  "197": { label: "Authorization or pre-certification absent", guidance: "deniable" },
  "204": { label: "Service not covered under the member plan", guidance: "deniable" },
  "253": { label: "Sequestration adjustment — informational only", guidance: "informational" },
};

export const DENIALS: Denial[] = [
  {
    id: "den-8801",
    caseId: "case-1043",
    payerId: "bcbs-il",
    payerName: "Blue Cross Blue Shield of Illinois",
    carcCode: "50",
    rarcCode: "N115",
    billedCents: 486000,
    deniedCents: 412000,
    receivedAt: "2026-11-27",
    lines: [
      { cpt: "97110", units: 12, reason: "Medical necessity not established for extended PT course" },
      { cpt: "97140", units: 6, reason: "Bundled with 97110 per payer edit" },
    ],
  },
  {
    id: "den-8802",
    caseId: "case-1044",
    payerId: "aetna",
    payerName: "Aetna Better Health",
    carcCode: "16",
    rarcCode: "M80",
    billedCents: 129400,
    deniedCents: 129400,
    receivedAt: "2026-11-29",
    lines: [{ cpt: "80053", units: 14, reason: "Modifier 54 reported on a global-period service" }],
  },
  {
    id: "den-8803",
    caseId: "case-1042",
    payerId: "bcbs-il",
    payerName: "Blue Cross Blue Shield of Illinois",
    carcCode: "197",
    rarcCode: null,
    billedCents: 92000,
    deniedCents: 92000,
    receivedAt: "2026-12-01",
    lines: [{ cpt: "99214", units: 1, reason: "No prior authorization on file for out-of-network visit" }],
  },
];

export const PAYER_POLICIES: PayerPolicy[] = [
  {
    id: "pol-bcbs-50-v3",
    payerId: "bcbs-il",
    version: 3,
    effectiveFrom: "2026-07-01",
    sourceUrl: "https://example-payer.test/policies/medical-necessity-pt",
    bodyText:
      "Medical necessity for physical therapy is established by documented functional improvement across a treatment course. Extended courses beyond eight visits require objective range-of-motion measures and a physician attestation.",
  },
  {
    id: "pol-aetna-16-v1",
    payerId: "aetna",
    version: 1,
    effectiveFrom: "2026-01-15",
    sourceUrl: "https://example-payer.test/policies/modifier-54",
    bodyText:
      "Modifier 54 is not valid on laboratory services; corrected claims must resubmit with modifier 90 or without a surgical modifier. Submission errors under CARC 16 may be corrected and resubmitted within 180 days.",
  },
  {
    id: "pol-bcbs-197-v2",
    payerId: "bcbs-il",
    version: 2,
    effectiveFrom: "2026-03-01",
    sourceUrl: "https://example-payer.test/policies/prior-auth-retro",
    bodyText:
      "Retroactive authorization may be requested for urgent out-of-network evaluation and management visits when the member could not reasonably obtain prior authorization. Appeals must attach the visit note and the authorization denial record.",
  },
];

const DRAFTS: AppealDraft[] = [];

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export const DRAFT_MODEL = "casepilot-appeal-v1";
export const DRAFT_PROMPT_VERSION = "appeal-prompt-2026-11";

export function listDenials(caseId?: Case["id"]): Denial[] {
  return caseId ? DENIALS.filter((d) => d.caseId === caseId) : DENIALS;
}

export function getDenial(id: string): Denial | undefined {
  return DENIALS.find((d) => d.id === id);
}

/** Resolves the linked Case strictly through the data layer in ./data. */
export function getDenialCase(denial: Denial): Case | undefined {
  return CASES.find((c) => c.id === denial.caseId);
}

function terms(input: string): string[] {
  return input
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 3);
}

/** Keyword stand-in for the future embeddings/vector index. Ranks seeded PayerPolicy rows. */
export function scorePolicies(carcCode: string, payerId?: string): PolicyMatch[] {
  const keyTerms = new Set(terms(`${carcCode} ${CARC_LABELS[carcCode]?.label ?? ""}`));
  return PAYER_POLICIES.map((policy) => {
    const bodyTerms = new Set(terms(policy.bodyText));
    const matched = [...keyTerms].filter((t) => bodyTerms.has(t));
    let score = matched.length * 2;
    if (payerId && policy.payerId === payerId) score += 5;
    return { policy, score, matched };
  }).sort((a, b) => b.score - a.score || b.policy.version - a.policy.version);
}

/**
 * Builds a grounded draft proposal. Deterministic, synchronous work wrapped in a promise so the
 * call site matches the future generation adapter (model call + policy retrieval). Never persists
 * and never transmits; saveDraft() records the reviewer's intent separately.
 */
export async function generateAppealDraft(
  denial: Denial,
  policies: PayerPolicy[],
): Promise<AppealDraft> {
  const carc = CARC_LABELS[denial.carcCode];
  const cited = policies.slice(0, 3);

  const lines = denial.lines
    .map((l) => `  - CPT ${l.cpt} (${l.units} unit${l.units === 1 ? "" : "s"}): ${l.reason}`)
    .join("\n");

  const citations = cited.length
    ? cited
        .map(
          (p) =>
            `  - ${p.payerId} policy v${p.version} (effective ${p.effectiveFrom}): ${p.bodyText}`,
        )
        .join("\n")
    : "  - No policy evidence attached. Cite the payer manual at filing time.";

  const body = [
    denial.receivedAt,
    "",
    denial.payerName,
    "Attn: Appeals Department",
    "",
    `Re: Appeal of denial ${denial.id} — CARC ${denial.carcCode}${
      denial.rarcCode ? ` / RARC ${denial.rarcCode}` : ""
    }`,
    "",
    `We appeal the ${money(denial.deniedCents)} denial of ${money(
      denial.billedCents,
    )} billed. The payer's stated reason — ${
      carc?.label ?? "unspecified"
    } — is contested for the following services:`,
    "",
    lines,
    "",
    "Grounded in the following payer policy:",
    "",
    citations,
    "",
    `The documentation on the linked case record supports the coding and medical necessity of these services. We request reprocessing and payment of ${money(
      denial.deniedCents,
    )}.`,
    "",
    "Respectfully,",
    "CasePilot appeals team",
  ].join("\n");

  return {
    id: `draft-${denial.id}-pending`,
    denialId: denial.id,
    revision: listDrafts(denial.id).length + 1,
    status: "draft",
    model: DRAFT_MODEL,
    promptVersion: DRAFT_PROMPT_VERSION,
    body,
    createdAt: new Date().toISOString(),
  };
}

/** Future row: AppealDraft(denial_id, revision, status, model, prompt_version, body). */
export function saveDraft(input: {
  denialId: string;
  body: string;
  model: string;
  promptVersion: string;
  status?: "draft" | "approved";
}): AppealDraft {
  const previous = DRAFTS.filter((d) => d.denialId === input.denialId);
  const draft: AppealDraft = {
    id: `draft-${input.denialId}-r${previous.length + 1}`,
    denialId: input.denialId,
    revision: previous.length + 1,
    status: input.status ?? "draft",
    model: input.model,
    promptVersion: input.promptVersion,
    body: input.body,
    createdAt: new Date().toISOString(),
  };
  DRAFTS.push(draft);
  return draft;
}

export function listDrafts(denialId: string): AppealDraft[] {
  return DRAFTS.filter((d) => d.denialId === denialId);
}
