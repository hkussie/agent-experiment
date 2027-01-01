"use client";

import { useMemo, useState } from "react";

import { CONFIDENCE_THRESHOLD, FIELD_LABELS, type ExtractedField } from "@/lib/intake";

export type IntakeConfirmProps = {
  sessionId: string;
  caseId: string;
  transcriptText: string;
  durationSec: number;
  audioRef: string;
  reviewer: string;
  fields: ExtractedField[];
  extractionFailed?: boolean;
  onRetry?: () => void | Promise<void>;
};

function formatDuration(sec: number): string {
  const minutes = Math.floor(sec / 60);
  const seconds = Math.round(sec % 60);
  return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
}

export default function IntakeConfirm({
  sessionId,
  caseId,
  transcriptText,
  durationSec,
  audioRef,
  reviewer,
  fields,
  extractionFailed = false,
  onRetry,
}: IntakeConfirmProps) {
  const seed = useMemo(() => {
    const next: Record<string, string> = {};
    for (const field of fields) {
      // Low-confidence candidates are never echoed back as guesses: the reviewer starts from an empty box.
      next[field.key] = field.confidence >= CONFIDENCE_THRESHOLD ? field.value : "";
    }
    return next;
  }, [fields]);

  const [drafts, setDrafts] = useState<Record<string, string>>(seed);
  const [confirmed, setConfirmed] = useState<Record<string, string>>({});
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);

  if (extractionFailed) {
    return (
      <section data-testid="intake-extraction-failed" className="rounded-xl border border-amber-300 bg-amber-50 p-5">
        <h2 className="text-lg font-semibold text-amber-900">Extraction failed</h2>
        <p className="mt-1 text-sm text-amber-800">
          Single-shot extraction for session {sessionId} did not finish in time. Nothing was written to the case.
        </p>
        <button
          type="button"
          data-testid="intake-retry-button"
          disabled={retrying}
          onClick={async () => {
            setRetrying(true);
            try {
              await onRetry?.();
            } finally {
              setRetrying(false);
            }
          }}
          className="mt-3 rounded-md bg-amber-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {retrying ? "Retrying…" : "Retry extraction"}
        </button>
      </section>
    );
  }

  const activeField = fields.find((field) => field.key === activeKey);
  const highlight =
    activeField && activeField.spanEnd > activeField.spanStart
      ? {
          before: transcriptText.slice(0, activeField.spanStart),
          mid: transcriptText.slice(activeField.spanStart, activeField.spanEnd),
          after: transcriptText.slice(activeField.spanEnd),
        }
      : null;

  const confirmedCount = Object.keys(confirmed).length;

  function confirmField(key: string) {
    const value = (drafts[key] ?? "").trim();
    if (!value) return;
    setConfirmed((prev) => ({ ...prev, [key]: new Date().toISOString() }));
  }

  return (
    <section
      data-testid="intake-confirm"
      data-session-id={sessionId}
      data-case-id={caseId}
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Voice intake review</h2>
          <p className="text-sm text-slate-600">
            {formatDuration(durationSec)} call · audio ref <code className="text-xs">{audioRef}</code> · reviewer {reviewer}
          </p>
        </div>
        <p data-testid="intake-confirmed-count" className="text-sm font-medium text-slate-700">
          {confirmedCount} / {fields.length} fields confirmed
        </p>
      </header>

      <div
        data-testid="intake-transcript"
        className="max-h-40 overflow-auto rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700"
      >
        {highlight ? (
          <span>
            {highlight.before}
            <mark data-testid="intake-transcript-span" className="rounded bg-amber-200 px-0.5">
              {highlight.mid}
            </mark>
            {highlight.after}
          </span>
        ) : (
          <span>{transcriptText}</span>
        )}
      </div>

      <ul className="space-y-2">
        {fields.map((field) => {
          const low = field.confidence < CONFIDENCE_THRESHOLD;
          const value = drafts[field.key] ?? "";
          const stamped = confirmed[field.key];
          const corrected = Boolean(stamped) && value.trim() !== field.value.trim();
          const label = FIELD_LABELS[field.key];
          return (
            <li key={field.key} data-testid={`intake-field-${field.key}`} className="rounded-lg border border-slate-200 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid={`intake-field-source-${field.key}`}
                  onClick={() => setActiveKey(activeKey === field.key ? null : field.key)}
                  className="text-sm font-medium text-slate-900 underline-offset-2 hover:underline"
                >
                  {label}
                </button>
                <span
                  data-testid={`intake-field-confidence-${field.key}`}
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    low ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {low ? "low confidence" : `${Math.round(field.confidence * 100)}% confidence`}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  data-testid={`intake-field-input-${field.key}`}
                  aria-label={label}
                  value={value}
                  placeholder={low ? "Not extracted — type what you heard" : "Confirm spoken value"}
                  onChange={(event) => setDrafts((prev) => ({ ...prev, [field.key]: event.target.value }))}
                  className="min-w-0 flex-1 rounded-md border border-slate-300 px-2 py-1.5 text-sm text-slate-900"
                />
                <button
                  type="button"
                  data-testid={`intake-field-confirm-${field.key}`}
                  disabled={value.trim().length === 0 || Boolean(stamped)}
                  onClick={() => confirmField(field.key)}
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
                >
                  {stamped ? "Confirmed" : "Confirm"}
                </button>
              </div>
              {stamped ? (
                <p data-testid={`intake-field-confirmed-${field.key}`} className="mt-1 text-xs text-emerald-700">
                  Confirmed by {reviewer} at {stamped}
                  {corrected ? " · corrected from transcript" : ""}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>

      <p className="text-xs text-slate-500">
        Proposals only — no field reaches the case record until you confirm it yourself.
      </p>
    </section>
  );
}
