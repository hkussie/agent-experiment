"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { CASES } from "@/lib/data";
import type { Case } from "@/lib/types";

/**
 * Approval-gated filing review screen (surface only).
 * Reads the case via lib/data.ts exports; once POST /api/submissions exists this
 * screen POSTs {caseId, approvals[]} and polls GET /api/submissions/[id].
 * Nothing here invokes browser automation: status can never leave "draft".
 * Blockers (flagged, not built): auth required, durable queue required,
 * receipt object storage, egress/ToS review.
 */

type FieldSpec = { fieldKey: string; label: string; value: string };

const PORTALS: Record<Case["category"], string> = {
  benefits: "county-benefits-portal",
  insurance: "insurer-appeal-portal",
  medical_billing: "clearinghouse-portal",
  immigration: "agency-efiling-portal",
};

function deriveFields(c: Case): FieldSpec[] {
  const evidence =
    c.checklist.filter((i) => i.done).map((i) => i.label).join("; ") || "nothing collected yet";
  return [
    { fieldKey: "applicant", label: "Applicant of record", value: c.applicant },
    { fieldKey: "matter", label: "Matter title", value: c.title },
    { fieldKey: "portal", label: "Target portal", value: PORTALS[c.category] },
    { fieldKey: "evidence", label: "Evidence bundle", value: evidence },
  ];
}

export default function SubmitReviewPage() {
  const params = useParams<{ id: string }>();
  const caseId = typeof params?.id === "string" ? params.id : "";
  const record = useMemo(() => CASES.find((c) => c.id === caseId), [caseId]);
  const fields = useMemo(() => (record ? deriveFields(record) : []), [record]);
  const [approved, setApproved] = useState<Record<string, boolean>>({});
  const [recorded, setRecorded] = useState(false);

  if (!record) {
    return (
      <main data-testid="submit-unknown-case" className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-xl font-semibold text-slate-100">No case “{caseId}”</h1>
        <p className="mt-2 text-sm text-slate-400">The filing gate only opens for seeded cases.</p>
      </main>
    );
  }

  const approvedCount = fields.filter((f) => approved[f.fieldKey]).length;
  const allApproved = fields.length > 0 && approvedCount === fields.length;

  return (
    <main
      data-testid="submit-review"
      data-case-id={record.id}
      className="mx-auto max-w-3xl space-y-6 px-6 py-12"
    >
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold text-slate-100">Filing approval gate</h1>
        <p className="text-sm text-slate-400">
          {record.title} · reviewer <span data-testid="session-actor">demo-analyst</span>
        </p>
        <p data-testid="approval-progress" className="text-sm text-slate-300">
          {approvedCount}/{fields.length} fields approved
        </p>
        <p
          data-testid="submission-status"
          data-status="draft"
          className="inline-block rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300"
        >
          {recorded ? "draft · approvals recorded" : "draft"}
        </p>
      </header>

      <ul data-testid="field-approvals" className="space-y-3">
        {fields.map((f) => (
          <li
            key={f.fieldKey}
            data-testid={`field-row-${f.fieldKey}`}
            className="rounded-lg border border-slate-700 bg-slate-900/60 p-3"
          >
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                data-testid={`approve-${f.fieldKey}`}
                checked={Boolean(approved[f.fieldKey])}
                onChange={(e) =>
                  setApproved((prev) => ({ ...prev, [f.fieldKey]: e.target.checked }))
                }
                className="mt-1 h-4 w-4 accent-emerald-500"
              />
              <span className="space-y-1">
                <span className="block text-sm font-medium text-slate-200">{f.label}</span>
                <span
                  data-testid={`field-value-${f.fieldKey}`}
                  className="block break-words text-xs text-slate-400"
                >
                  {f.value}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      <button
        type="button"
        data-testid="record-approvals-button"
        disabled={!allApproved}
        onClick={() => setRecorded(true)}
        className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
      >
        Record approvals (no submission)
      </button>

      <section data-testid="blockers-notice" className="rounded-lg border border-slate-700 p-3 text-xs text-slate-400">
        Automation is not wired: <strong>auth required</strong> (identity for each approval),
        <strong> queue required</strong> (multi-minute browser worker outside Next.js),
        receipt object storage and egress/ToS sign-off pending. Status stays “draft”.
      </section>

      <ol data-testid="submission-timeline" className="space-y-1 text-xs text-slate-400">
        <li>draft created</li>
        <li>{recorded ? "approvals recorded" : "awaiting per-field approvals"}</li>
        <li>handoff to automation worker — blocked (no worker)</li>
        <li>receipt — not available</li>
      </ol>
    </main>
  );
}
