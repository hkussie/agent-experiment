import type { Metadata } from "next";
import Link from "next/link";
import { CASES } from "@/lib/data";
import { CONFLICTS, FIELD_VALUES, FORM_TEMPLATES, PACKETS } from "@/lib/preflight";
import type { PreflightConflict } from "@/components/PreflightPanel";
import PreflightPanel from "@/components/PreflightPanel";

export const metadata: Metadata = {
  title: "Packet preflight — CasePilot",
  description:
    "Deterministic cross-form consistency checks for immigration and benefits packets.",
};

type CaseLite = { id: string; title?: string; applicant?: string };

function buildConflicts(packetId: string): PreflightConflict[] {
  return CONFLICTS.filter((c) => c.packetId === packetId).map((conflict) => ({
    id: conflict.id,
    ruleId: conflict.ruleId,
    severity: conflict.severity,
    status: conflict.status,
    summary: conflict.summary,
    detail: conflict.detail,
    fields: conflict.fieldIds.map((fieldId) => {
      const value = FIELD_VALUES.find((v) => v.packetId === packetId && v.fieldId === fieldId);
      const form = FORM_TEMPLATES.find((t) => t.formId === value?.formId);
      return {
        formId: value?.formId ?? "unknown-form",
        formName: form?.name ?? value?.formId ?? "Unknown form",
        fieldId,
        fieldLabel: form?.fields.find((f) => f.fieldId === fieldId)?.label ?? fieldId,
        value: value?.value ?? "not on file",
        sourcePage: value?.sourcePage ?? 0,
      };
    }),
  }));
}

export default function PreflightPage() {
  return (
    <main data-testid="preflight-page" className="mx-auto w-full max-w-5xl px-6 py-10">
      <header className="border-b border-slate-200 pb-6">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">Preflight</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Packet consistency check</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Cross-form rules compare names, dates, addresses and employment entries inside a packet.
          Every flag cites the exact field and source page it came from. Flags are proposals for a
          reviewer — nothing is filed or corrected automatically.
        </p>
      </header>

      <div data-testid="packet-list" className="mt-8 space-y-6">
        {PACKETS.map((packet) => {
          const caseRecord = CASES.find((c) => c.id === packet.caseId) as CaseLite | undefined;
          const forms = FORM_TEMPLATES.filter((t) => packet.formIds.includes(t.formId));
          const conflicts = buildConflicts(packet.id);

          return (
            <section
              key={packet.id}
              data-testid={`packet-card-${packet.id}`}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {caseRecord?.title ?? packet.id}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    <span data-testid={`packet-id-${packet.id}`}>{packet.id}</span>
                    {caseRecord ? (
                      <>
                        {" · "}
                        <Link
                          data-testid={`packet-case-link-${packet.id}`}
                          href={`/cases/${caseRecord.id}`}
                          className="font-medium text-slate-700 underline-offset-2 hover:underline"
                        >
                          {caseRecord.applicant ?? caseRecord.id}
                        </Link>
                      </>
                    ) : null}
                  </p>
                </div>
                <span
                  data-testid={`packet-flag-count-${packet.id}`}
                  className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200"
                >
                  {conflicts.length} flag{conflicts.length === 1 ? "" : "s"}
                </span>
              </div>

              <ul
                data-testid={`packet-forms-${packet.id}`}
                className="mt-4 flex flex-wrap gap-2"
              >
                {forms.map((form) => (
                  <li
                    key={form.formId}
                    data-testid={`packet-form-${packet.id}-${form.formId}`}
                    className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-700"
                  >
                    {form.formId} · ed. {form.edition}
                  </li>
                ))}
              </ul>

              <div className="mt-5">
                <PreflightPanel
                  packetId={packet.id}
                  packetLabel={caseRecord?.title ?? packet.id}
                  conflicts={conflicts}
                />
              </div>
            </section>
          );
        })}
      </div>

      <p className="mt-8 text-xs text-slate-500">
        Reviewer resolve/dismiss decisions are optimistic UI only today. They persist through{" "}
        <code className="rounded bg-slate-100 px-1">POST /api/preflight/conflicts/[id]</code> once the
        reviewer session helper in <code className="rounded bg-slate-100 px-1">src/lib/session.ts</code>{" "}
        is backed by real auth; conflict rows dedupe on (packet_id, rule_id, field_ids).
      </p>
    </main>
  );
}
