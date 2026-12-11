import Link from "next/link";
import { FORM_SPECS, PACKETS } from "@/lib/formspecs";
import { validatePacket } from "@/lib/validate";

// Auth: packets carry client-identifying document metadata. Until the fake
// session helper (src/lib/session.ts) lands, this page reads the seed array
// directly; then it becomes PACKETS.filter((p) => p.clientId === session.clientId).
type Packet = (typeof PACKETS)[number];
type FormSpec = (typeof FORM_SPECS)[number];

export const metadata = { title: "Packet linter — CasePilot" };

function pinnedSpec(packet: Packet): FormSpec | undefined {
  return FORM_SPECS.find((spec) => spec.id === packet.formSpecId);
}

function latestEdition(formId: string): string | undefined {
  const editions = FORM_SPECS.filter((spec) => spec.formId === formId).sort((a, b) =>
    a.effectiveFrom < b.effectiveFrom ? 1 : -1,
  );
  return editions[0]?.edition;
}

type Verdict = "ready" | "blocked" | "unscoped";

const VERDICT_STYLES: Record<Verdict, string> = {
  ready: "bg-emerald-100 text-emerald-800",
  blocked: "bg-rose-100 text-rose-800",
  unscoped: "bg-amber-100 text-amber-800",
};

function lintPacket(packet: Packet) {
  const spec = pinnedSpec(packet);
  if (!spec) {
    return { spec, verdict: "unscoped" as Verdict, results: [], failing: 0 };
  }
  const results = validatePacket(packet, spec);
  const failing = results.filter((result) => result.status === "fail").length;
  const verdict: Verdict = failing === 0 ? "ready" : "blocked";
  return { spec, verdict, results, failing };
}

export default function PacketsPage() {
  const rows = PACKETS.map((packet) => ({ packet, ...lintPacket(packet) }));
  const blocked = rows.filter((row) => row.verdict === "blocked").length;
  const ready = rows.filter((row) => row.verdict === "ready").length;

  return (
    <main data-testid="packets-page" className="mx-auto max-w-5xl px-6 py-10">
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
        Deterministic checks · no model calls · nothing auto-submitted
      </p>
      <h1 className="mt-2 text-3xl font-semibold text-slate-900">Packet spec linter</h1>
      <p className="mt-2 max-w-2xl text-slate-600">
        Every packet is pinned to the form edition it was assembled against. Rules run against
        curated, machine-checkable specs so mechanical rejections surface before filing.
      </p>

      <dl className="mt-6 flex flex-wrap gap-3 text-sm">
        <div data-testid="packet-stat-total" className="rounded-lg bg-slate-100 px-3 py-2">
          <dt className="text-slate-500">Packets</dt>
          <dd className="font-semibold text-slate-900">{rows.length}</dd>
        </div>
        <div data-testid="packet-stat-ready" className="rounded-lg bg-emerald-50 px-3 py-2">
          <dt className="text-emerald-700">Ready</dt>
          <dd className="font-semibold text-emerald-900">{ready}</dd>
        </div>
        <div data-testid="packet-stat-blocked" className="rounded-lg bg-rose-50 px-3 py-2">
          <dt className="text-rose-700">Blocked</dt>
          <dd className="font-semibold text-rose-900">{blocked}</dd>
        </div>
      </dl>

      <ul className="mt-8 space-y-5">
        {rows.map(({ packet, spec, verdict, results, failing }) => {
          const supersededBy = spec ? latestEdition(spec.formId) : undefined;
          const isSuperseded = supersededBy !== undefined && supersededBy !== packet.pinnedEdition;
          return (
            <li
              key={packet.id}
              data-testid={`packet-card-${packet.id}`}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-slate-900" data-testid={`packet-name-${packet.id}`}>
                    {packet.id}
                  </h2>
                  <p className="text-sm text-slate-500">
                    Form {packet.formSpecId} · edition {packet.pinnedEdition}
                    {spec ? ` · ${spec.jurisdiction}` : " · spec not found"}
                  </p>
                </div>
                <span
                  data-testid={`packet-verdict-${packet.id}`}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${VERDICT_STYLES[verdict]}`}
                >
                  {verdict} ({failing} failing)
                </span>
              </div>

              {isSuperseded && (
                <p
                  data-testid={`packet-superseded-${packet.id}`}
                  className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900"
                >
                  Pinned edition {packet.pinnedEdition} is superseded by {supersededBy}. Re-pin
                  before filing — background sweeps are not automated yet.
                </p>
              )}

              <ul className="mt-3 space-y-1 text-sm">
                {results.map((result) => (
                  <li
                    key={result.ruleId}
                    data-testid={`check-${packet.id}-${result.ruleId}`}
                    data-status={result.status}
                    className={result.status === "fail" ? "text-rose-700" : "text-slate-600"}
                  >
                    <span className="font-mono text-xs">{result.ruleId}</span> — {result.detail}
                  </li>
                ))}
                {results.length === 0 && (
                  <li className="text-slate-500">
                    No spec edition found for this packet; linter did not run.
                  </li>
                )}
              </ul>

              <Link
                href={`/cases/${packet.caseId}`}
                data-testid={`packet-case-link-${packet.id}`}
                className="mt-3 inline-block text-sm font-medium text-sky-700 hover:underline"
              >
                Open source case
              </Link>
            </li>
          );
        })}
      </ul>

      <p className="mt-8 text-sm">
        <Link href="/" data-testid="packets-back-home" className="text-sky-700 hover:underline">
          Back to dashboard
        </Link>
      </p>
    </main>
  );
}
