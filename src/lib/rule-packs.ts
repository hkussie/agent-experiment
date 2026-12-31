import { CASES } from "@/lib/data";
import type { Case } from "@/lib/types";

/**
 * Rule-pack persistence boundary. The arrays below are the only place this seed
 * content is declared (same contract as `lib/data.ts`); swap them for a DB
 * adapter behind these exports later.
 *
 * Future schema:
 *   rule_packs(id pk, payer, version_label, effective_at, status)
 *   rule_clauses(id pk, pack_id fk, code, condition_json, citation_url)
 *   cases.rule_pack_id    -> rule_packs(id)   -- NULL until backfill completes
 *   drafts.render_pack_id -> rule_packs(id)
 *
 * Migration: seed DEFAULT_RULE_PACK_ID (v0), backfill every seeded case and
 * template to it, then tighten cases.rule_pack_id to NOT NULL + FK. Pinning a
 * case is an audited write: once auth exists it records analyst actor_id.
 * Authoring/refreshing packs from payer policy PDFs is an ingestion queue
 * (scrape -> parse -> human approve) and is out of scope for this module.
 */

/** Roll-out kill switch: NEXT_PUBLIC_RULE_PACK_DIFF=0 hides the diff UI. */
export const RULE_PACK_DIFF_ENABLED = process.env.NEXT_PUBLIC_RULE_PACK_DIFF !== "0";
export const DEFAULT_RULE_PACK_ID = "pack-v0";

export type RulePackStatus = "active" | "superseded" | "draft";

export type RulePack = {
  id: string;
  payer: string;
  versionLabel: string;
  effectiveAt: string;
  status: RulePackStatus;
};

export type RuleClauseCondition = {
  procedureFamily: string;
  modifierAllowed: boolean;
  maxUnits: number;
  note: string;
};

export type RuleClause = {
  id: string;
  packId: string;
  code: string;
  condition: RuleClauseCondition;
  citationUrl: string;
};

export const RULE_PACKS: RulePack[] = [
  { id: "pack-v0", payer: "All payers (scaffold baseline)", versionLabel: "v0", effectiveAt: "2025-01-01", status: "active" },
  { id: "pack-2026-01", payer: "BlueShield", versionLabel: "v2026.01", effectiveAt: "2026-01-01", status: "superseded" },
  { id: "pack-2026-07", payer: "BlueShield", versionLabel: "v2026.07", effectiveAt: "2026-07-01", status: "active" },
];

const V2026_01_CLAUSES: RuleClause[] = [
  { id: "rc-2026-01-97110", packId: "pack-2026-01", code: "97110", citationUrl: "https://policy.blueshield.example/v2026.01#97110", condition: { procedureFamily: "physical_therapy", modifierAllowed: true, maxUnits: 4, note: "Timed PT codes; modifier 54 accepted." } },
  { id: "rc-2026-01-97140", packId: "pack-2026-01", code: "97140", citationUrl: "https://policy.blueshield.example/v2026.01#97140", condition: { procedureFamily: "manual_therapy", modifierAllowed: false, maxUnits: 2, note: "Manual therapy billed separately." } },
  { id: "rc-2026-01-99213", packId: "pack-2026-01", code: "99213", citationUrl: "https://policy.blueshield.example/v2026.01#99213", condition: { procedureFamily: "office_visit", modifierAllowed: true, maxUnits: 1, note: "Established patient, low complexity." } },
];

const V2026_07_CLAUSES: RuleClause[] = [
  { id: "rc-2026-07-97110", packId: "pack-2026-07", code: "97110", citationUrl: "https://policy.blueshield.example/v2026.07#97110", condition: { procedureFamily: "physical_therapy", modifierAllowed: false, maxUnits: 3, note: "Modifier 54 no longer accepted; unit cap reduced." } },
  { id: "rc-2026-07-97140", packId: "pack-2026-07", code: "97140", citationUrl: "https://policy.blueshield.example/v2026.07#97140", condition: { procedureFamily: "manual_therapy", modifierAllowed: false, maxUnits: 2, note: "Manual therapy billed separately." } },
  { id: "rc-2026-07-97112", packId: "pack-2026-07", code: "97112", citationUrl: "https://policy.blueshield.example/v2026.07#97112", condition: { procedureFamily: "neuromuscular_reeducation", modifierAllowed: true, maxUnits: 2, note: "Newly covered with prior auth." } },
];

/** v0 mirrors v2026.01 so every seeded case renders a versioned pack. */
export const RULE_CLAUSES: RuleClause[] = [
  ...V2026_01_CLAUSES.map((c) => ({ ...c, id: c.id.replace("rc-2026-01", "rc-v0"), packId: DEFAULT_RULE_PACK_ID })),
  ...V2026_01_CLAUSES,
  ...V2026_07_CLAUSES,
];

/** Backfill ledger: every seeded case is pinned to v0 until edited. */
export const BACKFILLED_CASE_PACKS: Record<string, string> = Object.fromEntries(
  CASES.map((c: Case) => [c.id, DEFAULT_RULE_PACK_ID]),
);

/** Session pins. Future home: cases.rule_pack_id (audited, actor-attributed). */
const pinnedCasePacks = new Map<string, string>();

export function getRulePack(packId: string): RulePack | undefined {
  return RULE_PACKS.find((p) => p.id === packId);
}

export function getClauses(packId: string): RuleClause[] {
  return RULE_CLAUSES.filter((c) => c.packId === packId);
}

export function getCaseRulePackId(caseId: string): string {
  return pinnedCasePacks.get(caseId) ?? BACKFILLED_CASE_PACKS[caseId] ?? DEFAULT_RULE_PACK_ID;
}

export function pinCaseToRulePack(caseId: string, packId: string): void {
  if (!getRulePack(packId)) throw new Error(`Unknown rule pack: ${packId}`);
  pinnedCasePacks.set(caseId, packId);
}

export type ClauseDiffKind = "added" | "removed" | "changed";

export type ClauseDiff = {
  code: string;
  kind: ClauseDiffKind;
  summary: string;
  citationUrl: string;
};

export type RulePackDiff = {
  beforePackId: string;
  afterPackId: string;
  changes: ClauseDiff[];
  added: number;
  removed: number;
  changed: number;
};

function conditionChanges(before: RuleClauseCondition, after: RuleClauseCondition): string[] {
  const parts: string[] = [];
  if (before.modifierAllowed !== after.modifierAllowed) {
    parts.push(`modifier now ${after.modifierAllowed ? "accepted" : "rejected"}`);
  }
  if (before.maxUnits !== after.maxUnits) parts.push(`unit cap ${before.maxUnits} → ${after.maxUnits}`);
  if (before.procedureFamily !== after.procedureFamily) parts.push(`family ${after.procedureFamily}`);
  if (before.note !== after.note) parts.push(after.note);
  return parts;
}

/** Pure diff over two clause sets — no I/O, no queue, safe to call anywhere. */
export function diffRulePacks(beforePackId: string, afterPackId: string): RulePackDiff {
  const before = new Map(getClauses(beforePackId).map((c) => [c.code, c]));
  const after = new Map(getClauses(afterPackId).map((c) => [c.code, c]));
  const codes = Array.from(new Set([...before.keys(), ...after.keys()])).sort();
  const changes: ClauseDiff[] = [];
  for (const code of codes) {
    const prev = before.get(code);
    const next = after.get(code);
    if (prev && !next) {
      changes.push({ code, kind: "removed", summary: `Code ${code} dropped from the pack.`, citationUrl: prev.citationUrl });
    } else if (!prev && next) {
      changes.push({ code, kind: "added", summary: `Code ${code} added — ${next.condition.note}`, citationUrl: next.citationUrl });
    } else if (prev && next) {
      const parts = conditionChanges(prev.condition, next.condition);
      if (parts.length > 0) {
        changes.push({ code, kind: "changed", summary: `${code}: ${parts.join("; ")}.`, citationUrl: next.citationUrl });
      }
    }
  }
  return {
    beforePackId,
    afterPackId,
    changes,
    added: changes.filter((c) => c.kind === "added").length,
    removed: changes.filter((c) => c.kind === "removed").length,
    changed: changes.filter((c) => c.kind === "changed").length,
  };
}
