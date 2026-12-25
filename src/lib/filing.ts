/**
 * Edition Guard — deterministic, reproducible filing-readiness evaluator.
 *
 * The evaluator is a pure function: no `Date.now()`, no I/O, no submission. The default
 * as-of date is derived from the case (`createdAt`), so every run is replayable and the
 * embedded `specSnapshot` mirrors what a persisted run would store.
 *
 * Future storage shape (swap path: replace the constants below with a DB adapter exposing
 * the same `getFormSpecs()` / `getDetectedEditions(caseId)` signatures — callers and the
 * evaluator do not change):
 *   form_spec(id, form_id, agency, edition_date, effective_from, effective_to,
 *             fee_amount_cents, fee_valid_from, fee_valid_to, required_evidence[])
 *   form_spec_source(spec_id, source_url, retrieved_at)
 *   case_document(case_id, doc_type, detected_edition, detection_confidence, storage_key)
 *   filing_readiness_run(id, case_id, as_of_date, form_spec_snapshot jsonb, findings jsonb)
 *   checklist_draft(run_id, status, author_id)
 *
 * Human-in-the-loop: findings are advisory. Nothing is filed, exported, or auto-submitted.
 */
import type { Case } from "./types";

export type SourceRef = { sourceUrl: string; retrievedAt: string };

export type FormSpec = {
  formId: string;
  agency: "USCIS";
  editionDate: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  feeAmountCents: number;
  feeValidFrom: string;
  feeValidTo: string | null;
  requiredEvidence: string[];
  source: SourceRef;
};

export type DetectedEdition = {
  caseId: string;
  formId: string;
  docType: string;
  detectedEdition: string | null;
  declaredFeeCents: number | null;
  detectionConfidence: "manual" | "high" | "low";
};

export type FindingCode =
  | "superseded_edition"
  | "unknown_edition"
  | "no_effective_edition"
  | "fee_mismatch"
  | "fee_window_missing"
  | "required_evidence"
  | "no_documents_detected";

export type Finding = {
  code: FindingCode;
  severity: "blocking" | "warning" | "info";
  formId: string;
  message: string;
};

export type ReadinessResult = {
  caseId: string;
  asOfDate: string;
  status: "ready" | "needs_attention";
  findings: Finding[];
  specSnapshot: FormSpec[];
};

const SOURCE: SourceRef = {
  sourceUrl: "https://www.uscis.gov/forms/all-forms",
  retrievedAt: "2026-11-15",
};

function spec(
  formId: string,
  editionDate: string,
  effectiveFrom: string,
  effectiveTo: string | null,
  feeAmountCents: number,
  feeValidFrom: string,
  feeValidTo: string | null,
  requiredEvidence: string[],
): FormSpec {
  return {
    formId, agency: "USCIS", editionDate, effectiveFrom, effectiveTo,
    feeAmountCents, feeValidFrom, feeValidTo, requiredEvidence, source: SOURCE,
  };
}

const FORM_SPECS: FormSpec[] = [
  spec("I-485", "2025-02-10", "2025-02-10", null, 144000, "2024-04-01", null, ["I-693 medical exam", "I-864 affidavit of support", "civil documents"]),
  spec("I-485", "2023-06-01", "2023-06-01", "2025-02-09", 122500, "2023-06-01", "2024-03-31", ["I-693 medical exam", "I-864 affidavit of support"]),
  spec("I-130", "2024-09-12", "2024-09-12", null, 67500, "2024-04-01", null, ["marriage certificate", "passport biographic page"]),
  spec("I-765", "2025-05-20", "2025-05-20", null, 47000, "2024-04-01", "2026-03-31", ["I-94 arrival record"]),
  spec("N-400", "2025-01-15", "2025-01-15", null, 76000, "2025-01-15", null, ["green card copy", "tax transcripts"]),
];

const DETECTED_EDITIONS: DetectedEdition[] = [
  { caseId: "case-1045", formId: "I-485", docType: "adjustment_of_status", detectedEdition: "2023-06-01", declaredFeeCents: 122500, detectionConfidence: "manual" },
  { caseId: "case-1045", formId: "I-765", docType: "employment_authorization", detectedEdition: "2025-05-20", declaredFeeCents: 47000, detectionConfidence: "manual" },
];

export function getFormSpecs(): FormSpec[] {
  return FORM_SPECS.map((s) => ({ ...s, requiredEvidence: [...s.requiredEvidence] }));
}

export function getDetectedEditions(caseId: string): DetectedEdition[] {
  return DETECTED_EDITIONS.filter((d) => d.caseId === caseId).map((d) => ({ ...d }));
}

function inWindow(date: string, from: string, to: string | null): boolean {
  return date >= from && (to === null || date <= to);
}

export function feeAt(form: FormSpec, asOfDate: string): number | null {
  return inWindow(asOfDate, form.feeValidFrom, form.feeValidTo) ? form.feeAmountCents : null;
}

export function effectiveSpecs(asOfDate: string): FormSpec[] {
  return getFormSpecs().filter((s) => inWindow(asOfDate, s.effectiveFrom, s.effectiveTo));
}

export function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export function evaluateFilingReadiness(c: Case, asOfDate?: string): ReadinessResult {
  const asOf = asOfDate ?? c.createdAt;
  const effective = effectiveSpecs(asOf);
  const detected = getDetectedEditions(c.id);
  const findings: Finding[] = [];

  if (detected.length === 0) {
    findings.push({ code: "no_documents_detected", severity: "info", formId: "—", message: "No filing documents recorded for this case yet; enter editions manually to run the check." });
  }

  for (const doc of detected) {
    const current = effective
      .filter((s) => s.formId === doc.formId)
      .sort((a, b) => (a.editionDate < b.editionDate ? 1 : -1))[0];

    if (!current) {
      findings.push({ code: "no_effective_edition", severity: "blocking", formId: doc.formId, message: `${doc.formId}: no catalogued edition is in effect on ${asOf}.` });
      continue;
    }
    if (doc.detectedEdition === null) {
      findings.push({ code: "unknown_edition", severity: "warning", formId: doc.formId, message: `${doc.formId}: edition could not be read from the packet; confirm manually.` });
    } else if (doc.detectedEdition !== current.editionDate) {
      findings.push({ code: "superseded_edition", severity: "blocking", formId: doc.formId, message: `${doc.formId}: packet uses the ${doc.detectedEdition} edition; ${current.editionDate} is current as of ${asOf}.` });
    }

    const fee = feeAt(current, asOf);
    if (fee === null) {
      findings.push({ code: "fee_window_missing", severity: "warning", formId: doc.formId, message: `${doc.formId}: no published fee covers ${asOf}; verify with the current fee schedule before filing.` });
    } else if (doc.declaredFeeCents !== null && doc.declaredFeeCents !== fee) {
      findings.push({ code: "fee_mismatch", severity: "blocking", formId: doc.formId, message: `${doc.formId}: packet states ${formatUsd(doc.declaredFeeCents)}; fee as of ${asOf} is ${formatUsd(fee)}.` });
    }

    findings.push({ code: "required_evidence", severity: "info", formId: doc.formId, message: `${doc.formId} (${current.editionDate}): attach ${current.requiredEvidence.join("; ")}.` });
  }

  return {
    caseId: c.id,
    asOfDate: asOf,
    status: findings.some((f) => f.severity === "blocking") ? "needs_attention" : "ready",
    findings,
    specSnapshot: effective,
  };
}
