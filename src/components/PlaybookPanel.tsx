/**
 * PlaybookPanel — renders the in-force appeal playbook pack for a case:
 * payer + denial code + version, required-evidence slots, citation slots and
 * the packet checklist.
 *
 * Fed entirely by props from the server-rendered case page; this component
 * never imports `@/lib/data` or `@/lib/playbooks`, so the seed arrays stay
 * behind the persistence boundary. Target schema it visualises:
 *   playbooks(id, payer_id, denial_code, version, effective_date,
 *             required_evidence[], citation_slots[], checklist[])
 *   playbook_citations(playbook_id, source_url, quote, retrieved_at)
 *   org_playbook_overrides(org_id, playbook_id, delta)
 * Rows are never mutated in place — a pack can legitimately render as "not yet
 * in force" relative to the request's asOfDate. Citation sources stay locked
 * until real auth lands (fake session helper in `@/lib/session`).
 */

export type PlaybookLike = {
  readonly [key: string]: unknown;
  id?: string;
  version?: string | number;
  effectiveDate?: string;
  requiredEvidence?: readonly unknown[];
  citationSlots?: readonly unknown[];
  checklist?: readonly unknown[];
};

export type PlaybookPanelProps = {
  playbook?: PlaybookLike | null;
  payerName?: string;
  denialCode?: string;
  denialLabel?: string;
  appealDeadline?: string;
  asOfDate?: string;
  matchedBy?: string;
};

const STATUS_LABEL: Record<string, string> = {
  in_force: "In force",
  pending: "Not yet in force",
  unknown: "Effective date unverified",
  none: "No pack matched",
};

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function readLabel(value: unknown, fallback: string): string {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["label", "name", "title", "slot", "id"]) {
      const candidate = record[key];
      if (typeof candidate === "string") return candidate;
    }
  }
  return fallback;
}

function readDone(value: unknown): boolean | undefined {
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["done", "covered", "complete", "checked"]) {
      if (typeof record[key] === "boolean") return record[key] as boolean;
    }
  }
  return undefined;
}

export default function PlaybookPanel({
  playbook,
  payerName,
  denialCode,
  denialLabel,
  appealDeadline,
  asOfDate,
  matchedBy,
}: PlaybookPanelProps) {
  const evidence = asArray(playbook?.requiredEvidence);
  const citations = asArray(playbook?.citationSlots);
  const checklist = asArray(playbook?.checklist);
  const slots = evidence.length > 0 ? evidence : checklist;
  const version = playbook?.version;
  const effectiveDate = typeof playbook?.effectiveDate === "string" ? playbook.effectiveDate : undefined;

  const inForce = !playbook
    ? "none"
    : effectiveDate && asOfDate
      ? effectiveDate <= asOfDate
        ? "in_force"
        : "pending"
      : "unknown";

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" data-testid="playbook-panel">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900" data-testid="playbook-header">
          Appeal playbook
        </h2>
        <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700" data-testid="playbook-status">
          {STATUS_LABEL[inForce]}
        </span>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
        <div>
          <dt className="text-slate-500">Payer</dt>
          <dd className="font-medium text-slate-900" data-testid="playbook-payer">
            {payerName ?? "Unmatched payer"}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Denial code</dt>
          <dd className="font-medium text-slate-900" data-testid="playbook-denial-code">
            {denialCode ?? "—"}
            {denialLabel ? ` · ${denialLabel}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Pack version</dt>
          <dd className="font-medium text-slate-900" data-testid="playbook-version">
            {version !== undefined && version !== null ? String(version) : "—"}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Effective date</dt>
          <dd className="font-medium text-slate-900" data-testid="playbook-effective-date">
            {effectiveDate ?? "—"}
          </dd>
        </div>
      </dl>

      {matchedBy ? (
        <p className="mt-3 text-xs text-slate-500" data-testid="playbook-match-mode">
          Matched by {matchedBy.replace(/_/g, " ")}.
        </p>
      ) : null}

      {!playbook ? (
        <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-800" data-testid="playbook-fallback">
          No versioned pack matches this payer and denial code. The copilot falls back to the generic
          category template — review every claim before use.
        </p>
      ) : null}

      <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Required evidence</h3>
      <ul className="mt-2 space-y-1 text-sm text-slate-800" data-testid="playbook-evidence">
        {slots.length === 0 ? (
          <li className="text-xs text-slate-500" data-testid="playbook-evidence-empty">
            No evidence slots defined for this pack.
          </li>
        ) : (
          slots.map((slot, index) => {
            const done = readDone(slot);
            return (
              <li className="flex items-start gap-2" data-testid={`playbook-evidence-${index}`} key={`evidence-${index}`}>
                <span aria-hidden="true" className="mt-0.5 text-slate-400">
                  {done === true ? "✓" : done === false ? "○" : "•"}
                </span>
                <span>{readLabel(slot, `Evidence slot ${index + 1}`)}</span>
              </li>
            );
          })
        )}
      </ul>

      <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">Citation slots</h3>
      <ul className="mt-2 space-y-1 text-sm text-slate-800" data-testid="playbook-citations">
        {citations.length === 0 ? (
          <li className="text-xs text-slate-500" data-testid="playbook-citations-empty">
            No citations attached to this pack.
          </li>
        ) : (
          citations.map((slot, index) => (
            <li className="flex items-start gap-2" data-testid={`playbook-citation-${index}`} key={`citation-${index}`}>
              <span aria-hidden="true" className="mt-0.5 text-slate-400">
                ¶
              </span>
              <span>{readLabel(slot, `Citation slot ${index + 1}`)}</span>
            </li>
          ))
        )}
      </ul>
      <p className="mt-2 text-xs text-slate-500" data-testid="playbook-citations-locked">
        Source documents and quotes unlock with per-org sessions (auth required).
      </p>

      {appealDeadline ? (
        <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-700" data-testid="playbook-appeal-deadline">
          Appeal filing window closes {appealDeadline}.
        </p>
      ) : null}

      <p className="mt-3 text-xs text-slate-500" data-testid="playbook-human-review-note">
        Playbook-grounded drafts are proposals. A specialist reviews and submits — nothing is sent automatically.
      </p>
    </section>
  );
}
