import { CASES } from "./data";
import type { Case } from "./types";

/**
 * Persistence boundary for "Policy Drift Radar".
 *
 * Future storage shape (swap these arrays for a db adapter with identical exports,
 * mirroring lib/data.ts — no component or copilot code may read the seeds directly):
 *   policy_versions(id, payer_id, doc_title, effective_date, supersedes_id, raw_text, ingested_at)
 *   policy_diffs(id, from_version_id, to_version_id, change_type, cpt_code, field, old_value, new_value, confidence)
 *   case_policy_impact(case_id, diff_id, status)  -- status enum: open | amended | dismissed
 *
 * Impact is DERIVED by computeImpacts(); it is never hand-edited on Case.
 */

export type ChangeType = "added" | "removed" | "modified";
export type ImpactStatus = "open" | "amended" | "dismissed";

export type PolicyVersion = {
  id: string;
  payerId: string;
  docTitle: string;
  effectiveDate: string;
  supersedesId: string | null;
  rawText: string;
  ingestedAt: string;
};

export type PolicyDiff = {
  id: string;
  fromVersionId: string;
  toVersionId: string;
  changeType: ChangeType;
  cptCode: string | null;
  field: string;
  oldValue: string;
  newValue: string;
  confidence: number;
};

export type CaseImpact = { caseId: string; diffId: string; status: ImpactStatus };

type Rule = { cptCode: string | null; field: string; value: string };

const BCBS_2026_1 = `# BCBS-NC professional reimbursement policy v2026.1
97110 | therapeutic exercise | covered, 12 visits per year
97140 | manual therapy | bundled with 97110
99213 | office visit established | $92.50
20610 | joint injection | prior auth required`;

const BCBS_2026_2 = `# BCBS-NC professional reimbursement policy v2026.2
97110 | therapeutic exercise | covered, 8 visits per year
97140 | manual therapy | separately reimbursable with modifier 59
99213 | office visit established | $88.00
20610 | joint injection | prior auth required`;

export const POLICY_VERSIONS: PolicyVersion[] = [
  {
    id: "pv-bcbs-2026-1",
    payerId: "bcbs-nc",
    docTitle: "Professional reimbursement policy v2026.1",
    effectiveDate: "2026-01-01",
    supersedesId: null,
    rawText: BCBS_2026_1,
    ingestedAt: "2026-01-04T09:12:00.000Z",
  },
  {
    id: "pv-bcbs-2026-2",
    payerId: "bcbs-nc",
    docTitle: "Professional reimbursement policy v2026.2",
    effectiveDate: "2026-07-01",
    supersedesId: "pv-bcbs-2026-1",
    rawText: BCBS_2026_2,
    ingestedAt: "2026-06-18T16:40:00.000Z",
  },
];

export function parseRules(text: string): Rule[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"))
    .map((line) => {
      const [cpt, field, ...rest] = line.split("|").map((part) => part.trim());
      return {
        cptCode: cpt && cpt !== "-" ? cpt : null,
        field: field ?? "",
        value: rest.join(" | "),
      };
    });
}

const ruleKey = (r: Rule) => `${r.cptCode ?? "*"}|${r.field.toLowerCase()}`;

/** Pure structural diff between two version texts. Heuristic, proposal-only. */
export function diffPolicyTexts(from: PolicyVersion, to: PolicyVersion): PolicyDiff[] {
  const before = new Map(parseRules(from.rawText).map((r) => [ruleKey(r), r]));
  const after = new Map(parseRules(to.rawText).map((r) => [ruleKey(r), r]));
  const out: PolicyDiff[] = [];
  let n = 0;
  const add = (changeType: ChangeType, r: Rule, oldValue: string, newValue: string) => {
    out.push({
      id: `${to.id}-d${++n}`,
      fromVersionId: from.id,
      toVersionId: to.id,
      changeType,
      cptCode: r.cptCode,
      field: r.field,
      oldValue,
      newValue,
      confidence: changeType === "modified" ? 0.92 : 0.8,
    });
  };
  for (const [k, r] of after) {
    const prev = before.get(k);
    if (!prev) add("added", r, "not specified", r.value);
    else if (prev.value !== r.value) add("modified", r, prev.value, r.value);
  }
  for (const [k, r] of before) if (!after.has(k)) add("removed", r, r.value, "not specified");
  return out;
}

/** Seed diffs, derived from the seeded version pair — never hand-edited. */
export const POLICY_DIFFS: PolicyDiff[] = diffPolicyTexts(POLICY_VERSIONS[0], POLICY_VERSIONS[1]);

function matches(c: Case, d: PolicyDiff): boolean {
  const hay = `${c.title} ${c.summary} ${c.checklist.map((i) => i.label).join(" ")}`.toLowerCase();
  if (d.cptCode && hay.includes(d.cptCode)) return true;
  const field = d.field.toLowerCase();
  if (field.includes("modifier") && c.category === "medical_billing") return true;
  if ((field.includes("therapy") || field.includes("prior auth")) && c.category === "insurance") return true;
  if ((field.includes("income") || field.includes("residency")) && c.category === "benefits") return true;
  if (field.includes("translation") && c.category === "immigration") return true;
  return false;
}

/** Derive the case×diff triage rows. Nothing is written; status always starts "open". */
export function computeImpacts(diffs: PolicyDiff[] = POLICY_DIFFS): CaseImpact[] {
  const rows: CaseImpact[] = [];
  for (const diff of diffs) {
    for (const c of CASES) {
      if (matches(c, diff)) rows.push({ caseId: c.id, diffId: diff.id, status: "open" });
    }
  }
  return rows;
}
