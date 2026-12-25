/**
 * Deterministic eligibility evaluator.
 *
 * Pure functions only: no network calls, no model, no clock. Given the same case id and rule
 * set id, `screenCase` always returns the same outcome and the same result hash. Facts are
 * simulated deterministically from the case id here because this fixture does not carry a
 * facts snapshot; in production the caller passes the dated fact snapshot instead.
 */

export type ScreenOutcome = "eligible" | "ineligible" | "needs_review";

export type Citation = {
  ruleKey: string;
  citation: string;
  passed: boolean;
};

export type ScreenResult = {
  caseId: string;
  ruleSetId: string;
  ruleSetVersion: number;
  outcome: ScreenOutcome;
  resultHash: string;
  citations: Citation[];
};

export type RuleSet = {
  id: string;
  version: number;
  effectiveDate: string;
  summary: string;
};

type Rule = {
  key: string;
  citation: string;
  /** Maximum income as a percentage of the federal poverty line for this test. */
  maxIncomePct: number;
};

export const RULE_SETS: readonly RuleSet[] = [
  {
    id: "snap-fy2024",
    version: 1,
    effectiveDate: "2024-10-01",
    summary: "SNAP FY2024 income limits (130% FPL gross, 100% FPL net).",
  },
  {
    id: "snap-fy2025",
    version: 2,
    effectiveDate: "2025-10-01",
    summary: "SNAP FY2025 income limits; gross test widened to 150% FPL, net to 130% FPL.",
  },
  {
    id: "medicaid-magi-2026",
    version: 3,
    effectiveDate: "2026-01-01",
    summary: "Medicaid MAGI threshold update and new asset disregard (SPA 26-004).",
  },
];

const RULES_BY_VERSION: Record<number, readonly Rule[]> = {
  1: [
    {
      key: "gross-income-130",
      citation: "SNAP Manual § 4.2.1 — gross income ≤ 130% FPL",
      maxIncomePct: 130,
    },
    {
      key: "net-income-100",
      citation: "SNAP Manual § 4.2.3 — net income ≤ 100% FPL",
      maxIncomePct: 100,
    },
  ],
  2: [
    {
      key: "gross-income-150",
      citation: "SNAP Manual § 4.2.1 (rev. FY2025) — gross income ≤ 150% FPL",
      maxIncomePct: 150,
    },
    {
      key: "net-income-130",
      citation: "SNAP Manual § 4.2.3 (rev. FY2025) — net income ≤ 130% FPL",
      maxIncomePct: 130,
    },
  ],
  3: [
    {
      key: "magi-138",
      citation: "42 CFR § 435.118 — MAGI ≤ 138% FPL",
      maxIncomePct: 138,
    },
    {
      key: "asset-disregard",
      citation: "State Plan Amendment 26-004 — asset test disregarded",
      maxIncomePct: 250,
    },
  ],
};

const BORDERLINE_POINTS = 5;

function stableHash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function toHex8(n: number): string {
  return (n >>> 0).toString(16).padStart(8, "0");
}

function hashString(input: string): string {
  return `${toHex8(stableHash(input))}${toHex8(stableHash(`salt:${input}`))}`;
}

/** Stand-in for a dated fact snapshot: 60–139% FPL, stable per case. */
function caseIncomePct(caseId: string): number {
  return 60 + (stableHash(`income:${caseId}`) % 80);
}

/**
 * Evaluate one case against one rule set. Deterministic and side-effect free.
 */
export async function screenCase(caseId: string, ruleSetId: string): Promise<ScreenResult> {
  const ruleSet = RULE_SETS.find((rs) => rs.id === ruleSetId);
  if (!ruleSet) {
    throw new Error(`Unknown rule set: ${ruleSetId}`);
  }

  const rules = RULES_BY_VERSION[ruleSet.version] ?? [];
  const incomePct = caseIncomePct(caseId);

  const evaluated = rules.map((rule) => ({
    rule,
    passed: incomePct <= rule.maxIncomePct,
  }));

  const citations: Citation[] = evaluated.map(({ rule, passed }) => ({
    ruleKey: rule.key,
    citation: rule.citation,
    passed,
  }));

  const failing = evaluated.filter((entry) => !entry.passed);

  let outcome: ScreenOutcome;
  if (failing.length === 0) {
    outcome = "eligible";
  } else {
    const closestGap = Math.min(
      ...failing.map((entry) => incomePct - entry.rule.maxIncomePct),
    );
    outcome = closestGap <= BORDERLINE_POINTS ? "needs_review" : "ineligible";
  }

  const resultHash = hashString(
    [
      caseId,
      ruleSet.id,
      `v${ruleSet.version}`,
      outcome,
      ...citations.map((c) => `${c.ruleKey}:${c.passed ? "1" : "0"}`),
    ].join("|"),
  );

  return {
    caseId,
    ruleSetId: ruleSet.id,
    ruleSetVersion: ruleSet.version,
    outcome,
    resultHash,
    citations,
  };
}
