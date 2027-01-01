"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { CASES } from "@/lib/data";

type Severity = "fatal" | "warning" | "info" | "pass";

type Finding = {
  id: string;
  specId: string;
  label: string;
  severity: Severity;
  message: string;
};

const SEVERITIES: readonly string[] = ["fatal", "warning", "info", "pass"];

const SEVERITY_STYLES: Record<Severity, string> = {
  fatal: "border-red-200 bg-red-100 text-red-800",
  warning: "border-amber-200 bg-amber-100 text-amber-800",
  info: "border-slate-200 bg-slate-100 text-slate-700",
  pass: "border-emerald-200 bg-emerald-100 text-emerald-800",
};

function asText(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0 ? value : fallback;
}

function normalizeFinding(raw: unknown, index: number): Finding {
  const record = (raw ?? {}) as Record<string, unknown>;
  const specId = asText(record.spec_id ?? record.specId, `spec-${index + 1}`);
  const rawSeverity = asText(record.severity, "info").toLowerCase();
  const severity = (SEVERITIES.includes(rawSeverity) ? rawSeverity : "info") as Severity;
  return {
    id: `${specId}-${index}`,
    specId,
    label: asText(record.label ?? record.spec_label ?? record.title, specId),
    severity,
    message: asText(record.message ?? record.detail ?? record.reason, "No detail provided."),
  };
}

function extractFindings(payload: unknown): Finding[] {
  const nested = (payload as { findings?: unknown } | null)?.findings;
  const list: unknown[] = Array.isArray(payload) ? payload : Array.isArray(nested) ? nested : [];
  return list.map(normalizeFinding);
}

export default function PreflightPage() {
  const params = useParams<{ id: string }>();
  const caseId = typeof params?.id === "string" ? params.id : "";
  const caseRecord = useMemo(() => CASES.find((c) => c.id === caseId), [caseId]);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [findings, setFindings] = useState<Finding[]>([]);
  const [reviewed, setReviewed] = useState(false);

  useEffect(() => {
    if (!caseRecord) {
      setPhase("error");
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/preflight", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ caseId: caseRecord.id }),
        });
        const payload: unknown = await response.json();
        if (cancelled) return;
        setFindings(extractFindings(payload));
        setPhase("ready");
      } catch {
        if (cancelled) return;
        setFindings([]);
        setPhase("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [caseRecord]);

  if (!caseRecord) {
    return (
      <main data-testid="preflight-not-found" className="mx-auto max-w-3xl space-y-3 p-8">
        <h1 className="text-xl font-semibold">Case not found</h1>
        <Link data-testid="preflight-back-to-cases" href="/cases" className="text-blue-600 underline">
          Back to cases
        </Link>
      </main>
    );
  }

  const fatal = findings.filter((f) => f.severity === "fatal").length;
  const warnings = findings.filter((f) => f.severity === "warning").length;

  return (
    <main data-testid="preflight-page" className="mx-auto max-w-3xl space-y-6 p-8">
      <header className="space-y-1">
        <Link data-testid="preflight-back-to-case" href={`/cases/${caseRecord.id}`} className="text-sm text-blue-600 underline">
          ← Back to case
        </Link>
        <h1 data-testid="preflight-heading" className="text-2xl font-semibold">
          Submission preflight
        </h1>
        <p data-testid="preflight-case-title" className="text-sm text-slate-600">
          {caseRecord.title} · {caseRecord.applicant}
        </p>
        <p className="text-xs text-slate-500">
          Advisory only — nothing is auto-fixed, submitted, or blocked. A human must review every finding.
        </p>
      </header>

      {phase === "loading" && (
        <p data-testid="preflight-loading" className="text-sm text-slate-600">
          Running spec registry…
        </p>
      )}

      {phase === "error" && (
        <p data-testid="preflight-error" className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Preflight could not be completed. Review the package manually before sending.
        </p>
      )}

      {phase === "ready" && (
        <section className="space-y-3">
          <div className="flex gap-4 text-sm">
            <span data-testid="preflight-fatal-count" className="font-semibold text-red-700">
              {fatal} fatal
            </span>
            <span data-testid="preflight-warning-count" className="font-semibold text-amber-700">
              {warnings} warning
            </span>
          </div>
          <ul data-testid="preflight-findings" className="space-y-2">
            {findings.length === 0 && (
              <li data-testid="preflight-empty" className="rounded border border-slate-200 p-3 text-sm text-slate-600">
                No findings against the current spec versions.
              </li>
            )}
            {findings.map((finding) => (
              <li
                key={finding.id}
                data-testid={`preflight-finding-${finding.specId}`}
                className={`rounded border p-3 text-sm ${SEVERITY_STYLES[finding.severity]}`}
              >
                <p data-testid="preflight-finding-label" className="font-semibold">
                  {finding.label}
                </p>
                <p data-testid="preflight-finding-severity" className="text-xs uppercase tracking-wide">
                  {finding.severity} · {finding.specId}
                </p>
                <p data-testid="preflight-finding-message">{finding.message}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="flex items-center gap-3">
        <button
          type="button"
          data-testid="preflight-mark-reviewed"
          onClick={() => setReviewed(true)}
          disabled={reviewed || phase !== "ready"}
          className="rounded bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          Mark reviewed
        </button>
        {reviewed && (
          <span data-testid="preflight-reviewed-badge" className="text-sm text-emerald-700">
            Acknowledged by analyst — no changes applied automatically.
          </span>
        )}
      </footer>
    </main>
  );
}
