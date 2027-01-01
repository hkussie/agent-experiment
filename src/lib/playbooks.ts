/**
 * Versioned payer rule packs ("appeal playbooks").
 *
 * Target database schema (migration path — arrays below become a DB adapter):
 *   playbooks               unique on (payer_id, denial_code, effective_date);
 *                           rows are NEVER mutated in place so the in-force
 *                           version is reconstructable at any `asOfDate`.
 *   playbook_citations      (playbook_id, source_url, quote, retrieved_at)
 *   org_playbook_overrides  (org_id, playbook_id, delta) — auth required
 *   case_playbook_assignment(case_id, payer_id, denial_code, appeal_deadline)
 *                           stand-in until Case gains payerId/denialCode/
 *                           lineItems[]/appealDeadline in src/lib/types.ts
 * Semantic (embedding) retrieval is a later phase and needs its own note.
 * Auth required for real payer documents, citations and per-org overrides
 * (see src/lib/session.ts, not built yet).
 */

export type Payer = { id: string; name: string };

export type DenialCode = { id: string; payerId: string; code: string; label: string };

export type CitationSlot = {
  id: string;
  label: string;
  sourceUrl: string | null;
  quote: string | null;
};

export type Playbook = {
  id: string;
  payerId: string;
  denialCode: string;
  version: number;
  effectiveDate: string;
  requiredEvidence: string[];
  citationSlots: CitationSlot[];
  checklist: string[];
};

export type CasePlaybookAssignment = {
  caseId: string;
  payerId: string;
  denialCode: string;
  appealDeadline: string;
};

export const PAYERS: Payer[] = [
  { id: "bcbs-il", name: "Blue Cross Blue Shield of Illinois" },
  { id: "uhc", name: "UnitedHealthcare" },
  { id: "aetna", name: "Aetna" },
];

export const DENIAL_CODES: DenialCode[] = [
  { id: "dc-bcbs-mod54", payerId: "bcbs-il", code: "MOD-54", label: "Modifier 54 unsupported for billed surgical code" },
  { id: "dc-bcbs-nec72", payerId: "bcbs-il", code: "MED-NEC-72", label: "Not medically necessary per policy 7.2" },
  { id: "dc-uhc-mn117", payerId: "uhc", code: "MN-117", label: "Medical necessity — therapy visit limit" },
  { id: "dc-aetna-dx204", payerId: "aetna", code: "DX-204", label: "Diagnosis inconsistent with procedure" },
];

export const PLAYBOOKS: Playbook[] = [
  {
    id: "pb-bcbs-nec72-v1",
    payerId: "bcbs-il",
    denialCode: "MED-NEC-72",
    version: 1,
    effectiveDate: "2025-07-01",
    requiredEvidence: ["Denial letter", "Treating provider notes"],
    citationSlots: [{ id: "cit-bcbs-nec72-v1-a", label: "Policy 7.2 exclusion text", sourceUrl: null, quote: null }],
    checklist: ["Attach denial letter", "Attach provider notes"],
  },
  {
    id: "pb-bcbs-nec72-v2",
    payerId: "bcbs-il",
    denialCode: "MED-NEC-72",
    version: 2,
    effectiveDate: "2026-06-01",
    requiredEvidence: ["Denial letter", "Treating provider notes", "Clinical guideline citation", "Plan of care"],
    citationSlots: [
      { id: "cit-bcbs-nec72-v2-a", label: "Policy 7.2 exclusion text", sourceUrl: null, quote: null },
      { id: "cit-bcbs-nec72-v2-b", label: "InterQual criteria excerpt", sourceUrl: null, quote: null },
    ],
    checklist: ["Attach denial letter", "Attach provider notes", "Cite clinical guideline", "State requested remedy"],
  },
  {
    id: "pb-bcbs-mod54-v1",
    payerId: "bcbs-il",
    denialCode: "MOD-54",
    version: 1,
    effectiveDate: "2026-01-10",
    requiredEvidence: ["Remittance advice", "Corrected claim", "Operative note"],
    citationSlots: [{ id: "cit-bcbs-mod54-v1-a", label: "Modifier 54 definition", sourceUrl: null, quote: null }],
    checklist: ["Attach remittance advice", "Attach corrected claim", "Reference operative note"],
  },
  {
    id: "pb-uhc-mn117-v1",
    payerId: "uhc",
    denialCode: "MN-117",
    version: 1,
    effectiveDate: "2026-03-15",
    requiredEvidence: ["Denial letter", "PT session notes", "Plan of care", "Functional improvement log"],
    citationSlots: [
      { id: "cit-uhc-mn117-v1-a", label: "Visit-limit policy language", sourceUrl: null, quote: null },
      { id: "cit-uhc-mn117-v1-b", label: "State parity statute", sourceUrl: null, quote: null },
    ],
    checklist: ["Attach denial letter", "Attach PT notes", "Summarise functional gains", "Request full course"],
  },
  {
    id: "pb-aetna-dx204-v1",
    payerId: "aetna",
    denialCode: "DX-204",
    version: 1,
    effectiveDate: "2026-09-01",
    requiredEvidence: ["Denial letter", "Coding rationale"],
    citationSlots: [{ id: "cit-aetna-dx204-v1-a", label: "Coding policy reference", sourceUrl: null, quote: null }],
    checklist: ["Attach denial letter", "Document coding rationale"],
  },
];

export const CASE_PLAYBOOK_ASSIGNMENTS: CasePlaybookAssignment[] = [
  { caseId: "case-1043", payerId: "uhc", denialCode: "MN-117", appealDeadline: "2026-12-19" },
  { caseId: "case-1044", payerId: "bcbs-il", denialCode: "MOD-54", appealDeadline: "2026-12-28" },
];

const TODAY = new Date().toISOString().slice(0, 10);

function inForce(pbs: Playbook[], asOf: string): Playbook[] {
  return pbs.filter((p) => p.effectiveDate <= asOf);
}

function latest(list: Playbook[]): Playbook | null {
  let best: Playbook | null = null;
  for (const p of list) if (!best || p.effectiveDate > best.effectiveDate) best = p;
  return best;
}

function ruleKey(p: Playbook): string {
  return `${p.payerId}::${p.denialCode}`;
}

export function listPlaybooks(asOfDate: string = TODAY): Playbook[] {
  const current = new Map<string, Playbook>();
  for (const p of inForce(PLAYBOOKS, asOfDate)) {
    const existing = current.get(ruleKey(p));
    if (!existing || p.effectiveDate > existing.effectiveDate) current.set(ruleKey(p), p);
  }
  return [...current.values()].sort((a, b) => a.id.localeCompare(b.id));
}

export function getPlaybook(
  payerId: string,
  denialCode: string,
  asOfDate: string = TODAY,
): Playbook | null {
  const live = inForce(PLAYBOOKS, asOfDate);
  const current = latest(live.filter((p) => p.payerId === payerId && p.denialCode === denialCode));
  if (current) return current;

  // No pack is in force yet for this rule. Surface the latest scheduled pack
  // so the UI can still show its evidence/citation/checklist slots and mark it
  // as pending relative to `asOfDate`.
  return latest(PLAYBOOKS.filter((p) => p.payerId === payerId && p.denialCode === denialCode));
}
