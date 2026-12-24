"use client";

import { useMemo, useState } from "react";

export type PreAuditDocument = {
  id: string;
  case_id: string;
  version: number;
  text: string;
};

export type CodeSuggestion = {
  id: string;
  document_id: string;
  code_system: string;
  code: string;
  rationale: string;
  span_start: number;
  span_end: number;
  verifiable: boolean;
  validator_reason?: string;
};

type Decision = "accepted" | "rejected";
type SpanCheck = { ok: boolean; quote: string; reason: string };
type Row = { suggestion: CodeSuggestion; check: SpanCheck };

// Spans are Unicode code-point indices into the server-held note text.
function checkSpan(doc: PreAuditDocument, s: CodeSuggestion): SpanCheck {
  const cps = Array.from(doc.text);
  const { span_start: start, span_end: end } = s;
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > cps.length) {
    return { ok: false, quote: "", reason: "span out of range for the stored note version" };
  }
  const quote = cps.slice(start, end).join("");
  if (quote.trim().length === 0) {
    return { ok: false, quote, reason: "span resolves to empty text" };
  }
  if (!s.verifiable) {
    return {
      ok: false,
      quote,
      reason: s.validator_reason || "validator rejected: rationale does not lexically overlap the cited span",
    };
  }
  return { ok: true, quote, reason: s.validator_reason || "span resolves and supports the rationale" };
}

export default function PreAuditReview({
  doc,
  suggestions,
}: {
  doc: PreAuditDocument;
  suggestions: CodeSuggestion[];
}) {
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});

  const rows = useMemo<Row[]>(
    () => suggestions.map((suggestion) => ({ suggestion, check: checkSpan(doc, suggestion) })),
    [doc, suggestions],
  );

  const segments = useMemo(() => {
    const cps = Array.from(doc.text);
    const spans = rows
      .filter((r) => r.check.ok)
      .map((r) => ({ start: r.suggestion.span_start, end: r.suggestion.span_end, tag: r.suggestion.code }))
      .sort((a, b) => a.start - b.start);
    const out: { text: string; tag?: string }[] = [];
    let cursor = 0;
    for (const sp of spans) {
      if (sp.start < cursor) continue;
      if (sp.start > cursor) out.push({ text: cps.slice(cursor, sp.start).join("") });
      out.push({ text: cps.slice(sp.start, sp.end).join(""), tag: sp.tag });
      cursor = sp.end;
    }
    out.push({ text: cps.slice(cursor).join("") });
    return out;
  }, [doc, rows]);

  const verified = rows.filter((r) => r.check.ok).length;
  const blocked = rows.length - verified;
  const accepted = Object.values(decisions).filter((d) => d === "accepted").length;

  const decide = (id: string, decision: Decision) =>
    setDecisions((prev) => ({ ...prev, [id]: decision }));

  return (
    <section data-testid="preaudit-review" className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <header className="mb-4">
        <h2 className="text-lg font-semibold text-slate-900">Span-bound code pre-audit</h2>
        <p className="text-xs text-slate-500">
          Every suggested code must quote the stored note. Nothing is submitted — decisions stay local.
        </p>
      </header>

      <dl className="mb-4 grid grid-cols-3 gap-3 text-center text-sm">
        <div data-testid="preaudit-verified-count" className="rounded-lg bg-emerald-50 p-2 text-emerald-800">
          <dt className="text-[11px] uppercase tracking-wide">Verified</dt>
          <dd className="text-xl font-semibold">{verified}</dd>
        </div>
        <div data-testid="preaudit-blocked-count" className="rounded-lg bg-rose-50 p-2 text-rose-800">
          <dt className="text-[11px] uppercase tracking-wide">Blocked</dt>
          <dd className="text-xl font-semibold">{blocked}</dd>
        </div>
        <div data-testid="preaudit-accepted-count" className="rounded-lg bg-sky-50 p-2 text-sky-800">
          <dt className="text-[11px] uppercase tracking-wide">Accepted</dt>
          <dd className="text-xl font-semibold">{accepted}</dd>
        </div>
      </dl>

      <div className="grid gap-4 md:grid-cols-2">
        <article data-testid="preaudit-document" className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-800">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Stored note · v{doc.version}
          </p>
          <p data-testid="preaudit-note-text" className="whitespace-pre-wrap">
            {segments.map((seg, i) =>
              seg.tag ? (
                <mark key={i} data-testid={`span-highlight-${i}`} className="rounded bg-amber-200 px-0.5">
                  {seg.text}
                </mark>
              ) : (
                <span key={i}>{seg.text}</span>
              ),
            )}
          </p>
        </article>

        <ol className="space-y-3">
          {rows.map(({ suggestion: s, check }) => {
            const decision = decisions[s.id];
            return (
              <li
                key={s.id}
                data-testid={`preaudit-suggestion-${s.id}`}
                className={`rounded-lg border p-3 text-sm ${check.ok ? "border-emerald-200 bg-white" : "border-rose-200 bg-rose-50/60"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span data-testid={`suggestion-code-${s.id}`} className="font-mono text-xs font-semibold text-slate-900">
                    {s.code_system} {s.code}
                  </span>
                  <span
                    data-testid={`suggestion-verdict-${s.id}`}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${check.ok ? "bg-emerald-100 text-emerald-800" : "bg-rose-200 text-rose-900"}`}
                  >
                    {check.ok ? "span verified" : "not acceptable"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{s.rationale}</p>
                <p
                  data-testid={`suggestion-quote-${s.id}`}
                  className="mt-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700"
                >
                  {check.quote.length > 0 ? `“${check.quote}”` : "(no quote)"}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">{check.reason}</p>
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    data-testid={`suggestion-accept-${s.id}`}
                    disabled={!check.ok}
                    onClick={() => decide(s.id, "accepted")}
                    className="rounded border border-emerald-300 px-2 py-1 text-[11px] font-medium text-emerald-800 disabled:opacity-40"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    data-testid={`suggestion-reject-${s.id}`}
                    onClick={() => decide(s.id, "rejected")}
                    className="rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-700"
                  >
                    Reject
                  </button>
                  {decision ? (
                    <span data-testid={`suggestion-decision-${s.id}`} className="text-[11px] text-slate-500">
                      {decision}
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
