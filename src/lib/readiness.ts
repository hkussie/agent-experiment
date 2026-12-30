import type { Case } from "./types";

/**
 * Readiness Gate — deterministic pre-submission checks.
 *
 * Verdicts (pass/fail/unknown) are derived here and ONLY here. The copilot may
 * quote `reason` text but must never emit a verdict of its own.
 *
 * Everything in this module is pure: no clock writes, no persistence, no cron.
 * Expiry is computed at render from `Requirement.validTo`.
 *
 * Future storage shape (see architecture note, out of scope for this file):
 *   requirement(id, jurisdiction, agency_or_payer, form_edition, valid_from,
 *               valid_to, source_url, applies_when)
 *   requirement_check(case_id FK, requirement_id FK, requirement_version,
 *                     status enum('pass','fail','unknown'), evidence_ref,
 *                     checked_at, org_id)   -- org_id REQUIRED, auth gated
 * Writes land in a server action POST /api/cases/[id]/checks; artifacts in
 * server-only blob storage behind a route handler. Auth required first.
 */

export type RequirementStatus = "pass" | "fail" | "unknown";

export type Requirement = {
  id: string;
  title: string;
  jurisdiction: string;
  agencyOrPayer: string;
  formEdition: string;
  validFrom: string;
  validTo: string;
  sourceUrl: string;
  category: Case["category"];
  evidenceLabel: string;
};

/** Persisted row shape once this gate writes instead of derives. */
export type RequirementCheck = {
  caseId: string;
  requirementId: string;
  requirementVersion: string;
  status: RequirementStatus;
  evidenceRef: string | null;
  checkedAt: string;
};

export type ReadinessItem = {
  requirementId: string;
  caseId: string;
  title: string;
  status: RequirementStatus;
  reason: string;
  expiresInDays: number;
  evidenceLabel: string;
  citation: {
    jurisdiction: string;
    agencyOrPayer: string;
    formEdition: string;
    sourceUrl: string;
    validFrom: string;
    validTo: string;
  };
  checkedAt: string;
};

/**
 * Fixed scaffold clock so Playwright assertions stay stable. Production wiring
 * passes the request date instead; the derivation never reads Date.now().
 */
export const READINESS_NOW = "2026-12-05";

export const REQUIREMENTS: Requirement[] = [
  {
    id: "req-benefits-income",
    title: "Income verification, last three pay periods",
    jurisdiction: "US-WA",
    agencyOrPayer: "County SNAP office",
    formEdition: "FNS-643 (ed. 2026-01)",
    validFrom: "2026-01-01",
    validTo: "2027-03-31",
    sourceUrl: "https://www.fns.usda.gov/snap/fns-643",
    category: "benefits",
    evidenceLabel: "Collect last 3 pay stubs",
  },
  {
    id: "req-benefits-residency",
    title: "Residency attestation",
    jurisdiction: "US-WA",
    agencyOrPayer: "County SNAP office",
    formEdition: "DSHS-14-123 (ed. 2025-09)",
    validFrom: "2025-09-01",
    validTo: "2026-12-31",
    sourceUrl: "https://www.dshs.wa.gov/snap/residency",
    category: "benefits",
    evidenceLabel: "Landlord residency affidavit",
  },
  {
    id: "req-insurance-appeal-window",
    title: "Appeal filing within 180 days of denial",
    jurisdiction: "US",
    agencyOrPayer: "Policy #88-2091",
    formEdition: "Appeal Form v7",
    validFrom: "2026-06-01",
    validTo: "2026-12-20",
    sourceUrl: "https://www.cms.gov/appeals/external-review",
    category: "insurance",
    evidenceLabel: "Pull denial letter",
  },
  {
    id: "req-billing-modifier",
    title: "Modifier 54 usage corrected before resubmission",
    jurisdiction: "US",
    agencyOrPayer: "Commercial payer",
    formEdition: "CMS-1500 (02/12)",
    validFrom: "2026-01-01",
    validTo: "2026-12-31",
    sourceUrl: "https://www.cms.gov/medicare/coding",
    category: "medical_billing",
    evidenceLabel: "Correct modifier codes",
  },
  {
    id: "req-immigration-translation",
    title: "Certified English translation of civil documents",
    jurisdiction: "US",
    agencyOrPayer: "USCIS",
    formEdition: "I-485 (ed. 2026-02)",
    validFrom: "2026-02-01",
    validTo: "2027-06-30",
    sourceUrl: "https://www.uscis.gov/i-485",
    category: "immigration",
    evidenceLabel: "Certified translation of marriage cert",
  },
];

const DAY_MS = 86_400_000;

export function evaluateReadiness(c: Case, now: string = READINESS_NOW): ReadinessItem[] {
  const nowMs = Date.parse(`${now}T00:00:00Z`);
  return REQUIREMENTS.filter((r) => r.category === c.category).map((r) => {
    const expiresInDays = Math.floor((Date.parse(`${r.validTo}T00:00:00Z`) - nowMs) / DAY_MS);
    const item = c.checklist.find((i) => i.label === r.evidenceLabel);

    let status: RequirementStatus;
    let reason: string;
    if (expiresInDays < 0) {
      status = "fail";
      reason = `Form edition ${r.formEdition} expired ${Math.abs(expiresInDays)} day(s) before this check.`;
    } else if (!item) {
      status = "unknown";
      reason = `No document on this case is tracked against "${r.evidenceLabel}".`;
    } else if (!item.done) {
      status = "fail";
      reason = `Checklist item "${r.evidenceLabel}" is still open.`;
    } else {
      status = "pass";
      reason = `"${r.evidenceLabel}" collected; ${r.formEdition} valid for ${expiresInDays} more day(s).`;
    }

    return {
      requirementId: r.id,
      caseId: c.id,
      title: r.title,
      status,
      reason,
      expiresInDays,
      evidenceLabel: r.evidenceLabel,
      citation: {
        jurisdiction: r.jurisdiction,
        agencyOrPayer: r.agencyOrPayer,
        formEdition: r.formEdition,
        sourceUrl: r.sourceUrl,
        validFrom: r.validFrom,
        validTo: r.validTo,
      },
      checkedAt: now,
    };
  });
}

export function summarizeReadiness(items: ReadinessItem[]): {
  pass: number;
  fail: number;
  unknown: number;
  readyToSubmit: boolean;
} {
  const pass = items.filter((i) => i.status === "pass").length;
  const fail = items.filter((i) => i.status === "fail").length;
  const unknown = items.filter((i) => i.status === "unknown").length;
  return { pass, fail, unknown, readyToSubmit: items.length > 0 && pass === items.length };
}
