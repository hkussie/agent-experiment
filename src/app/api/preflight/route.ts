import { NextResponse } from "next/server";

import { CASES } from "@/lib/data";

/**
 * Submission Preflight API boundary.
 *
 * Preflight is the only execution path for the spec engine (invariant 3): the
 * registry and its validators never run inside a client component. The route is
 * read-only — findings are computed per request and persisted nowhere, nothing
 * is auto-fixed and nothing is hard-blocked (invariant 1, human-in-the-loop).
 *
 * Persistence note (v1): package items are derived from CASES via the local
 * registry below, findings are request-time only. Future tables:
 * case_package_items (metadata only, no blobs — document bytes need object
 * storage and are deferred), case_findings (audit trail) and
 * submission_spec_snapshot, so a sent case can be re-run against the spec
 * versions in force at send time. Org-scoped spec overrides are "auth required"
 * and therefore not exposed by this endpoint.
 */
export const runtime = "nodejs";

type Severity = "fatal" | "warning" | "info";

type SpecDefinition = {
  id: string;
  version: string;
  title: string;
  target_path: string;
  source_url: string;
};

type FindingRecord = {
  spec_id: string;
  severity: Severity;
  message: string;
  target_path: string;
  source_url: string;
};

/** In-repo spec registry. Versions are stable so findings stay reproducible. */
const SPECS: readonly SpecDefinition[] = [
  {
    id: "CA-PKG-001",
    version: "1.0.0",
    title: "Required case metadata",
    target_path: "case",
    source_url: "https://example.gov/specs/ca-pkg-001",
  },
  {
    id: "CA-PKG-002",
    version: "1.0.0",
    title: "Supporting documents attached",
    target_path: "case.documents",
    source_url: "https://example.gov/specs/ca-pkg-002",
  },
  {
    id: "CA-DATE-003",
    version: "1.0.0",
    title: "Filing deadline recorded",
    target_path: "case.deadline",
    source_url: "https://example.gov/specs/ca-date-003",
  },
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const hasText = (value: unknown): boolean =>
  typeof value === "string" && value.trim().length > 0;

const spec = (id: string): SpecDefinition =>
  SPECS.find((s) => s.id === id) ?? SPECS[0];

function finding(
  id: string,
  severity: Severity,
  message: string,
): FindingRecord {
  const definition = spec(id);
  return {
    spec_id: definition.id,
    severity,
    message,
    target_path: definition.target_path,
    source_url: definition.source_url,
  };
}

/**
 * Pure, read-only validator pass. Never mutates the case and never blocks a
 * send — every result is advisory and surfaced to a human reviewer.
 */
function runPreflight(caseRecord: unknown): FindingRecord[] {
  const findings: FindingRecord[] = [];
  if (!isRecord(caseRecord)) {
    return [
      finding("CA-PKG-001", "fatal", "Case record could not be read, so package metadata cannot be verified."),
    ];
  }

  if (!hasText(caseRecord.title) || !hasText(caseRecord.applicant)) {
    findings.push(
      finding(
        "CA-PKG-001",
        "fatal",
        "Case title and applicant name are required before submission.",
      ),
    );
  }

  const documents = caseRecord.documents;
  if (!Array.isArray(documents) || documents.length === 0) {
    findings.push(
      finding(
        "CA-PKG-002",
        "warning",
        "No supporting documents are attached to this case package.",
      ),
    );
  }

  if (!hasText(caseRecord.deadline) && !hasText(caseRecord.filingDeadline)) {
    findings.push(
      finding(
        "CA-DATE-003",
        "info",
        "No filing deadline is recorded for this case.",
      ),
    );
  }

  return findings;
}

type FindingView = {
  spec_id: string;
  severity: Severity;
  message: string;
  target_path: string;
  source_url: string;
};

function toSeverity(value: unknown): Severity {
  return value === "fatal" || value === "warning" || value === "info" ? value : "warning";
}

function toFinding(value: unknown): FindingView | null {
  if (!isRecord(value)) return null;
  const specId = typeof value.spec_id === "string" ? value.spec_id : "";
  if (!specId) return null;
  return {
    spec_id: specId,
    severity: toSeverity(value.severity),
    message: typeof value.message === "string" ? value.message : "",
    target_path: typeof value.target_path === "string" ? value.target_path : "",
    source_url: typeof value.source_url === "string" ? value.source_url : "",
  };
}

/** Accepts either `Finding[]` or a `{ findings: Finding[] }` envelope. */
function collectFindings(raw: unknown): FindingView[] {
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw.findings)
      ? raw.findings
      : [];
  return list.map(toFinding).filter((f): f is FindingView => f !== null);
}

function summarize(findings: FindingView[]): Record<Severity, number> {
  const totals: Record<Severity, number> = { fatal: 0, warning: 0, info: 0 };
  for (const finding of findings) totals[finding.severity] += 1;
  return totals;
}

/** Registry metadata only — lets the UI show which editions are in force. */
export async function GET() {
  return NextResponse.json(
    {
      specCount: SPECS.length,
      specs: SPECS.map((s) => ({
        spec_id: s.id,
        id: s.id,
        version: s.version,
        title: s.title,
        target_path: s.target_path,
        source_url: s.source_url,
      })),
      caseIds: CASES.map((c) => c.id),
    },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  // A parsed body that is not a JSON object is still malformed input for this
  // endpoint (arrays, strings, numbers, null, etc.).
  if (!isRecord(body)) {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const caseId = typeof body.caseId === "string" ? body.caseId : "";
  if (!caseId) {
    return NextResponse.json({ error: "caseId_required" }, { status: 400 });
  }

  const caseRecord = CASES.find((item) => item.id === caseId);
  if (!caseRecord) {
    return NextResponse.json({ error: "case_not_found" }, { status: 404 });
  }

  const findings = collectFindings(runPreflight(caseRecord));
  const summary = summarize(findings);

  return NextResponse.json(
    {
      caseId,
      runAt: new Date().toISOString(),
      findings,
      summary,
    },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}
