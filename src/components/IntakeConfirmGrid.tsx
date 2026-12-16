"use client";

import { useMemo, useState } from "react";
import {
  ELIGIBILITY_CRITICAL_KEYS,
  applyConfirmation,
  type ExtractedField,
} from "@/lib/intake";

const REVIEWER_ID = "rev-lynn";

function isCritical(fieldKey: string): boolean {
  return (ELIGIBILITY_CRITICAL_KEYS as readonly string[]).includes(fieldKey);
}

export default function IntakeConfirmGrid({
  caseId,
  sessionId,
  fields: initialFields,
}: {
  caseId: string;
  sessionId: string;
  fields: ExtractedField[];
}) {
  const [fields, setFields] = useState<ExtractedField[]>(initialFields);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState("");

  const blockingKeys = useMemo(
    () =>
      fields
        .filter((f) => isCritical(f.fieldKey) && f.status === "unconfirmed")
        .map((f) => f.fieldKey),
    [fields],
  );
  const pending = fields.filter((f) => f.status === "unconfirmed").length;

  function startEditing(field: ExtractedField) {
    setEditingKey(field.fieldKey);
    setDraftValue(field.value);
  }

  function stopEditing() {
    setEditingKey(null);
    setDraftValue("");
  }

  function saveCorrection(field: ExtractedField) {
    setFields((prev) =>
      applyConfirmation(prev, field.id, REVIEWER_ID, draftValue),
    );
    stopEditing();
  }

  function confirmField(field: ExtractedField) {
    const value = editingKey === field.fieldKey ? draftValue : undefined;
    setFields((prev) => applyConfirmation(prev, field.id, REVIEWER_ID, value));
    stopEditing();
  }

  return (
    <section
      data-testid="intake-confirm-grid"
      data-case-id={caseId}
      data-session-id={sessionId}
      className="mt-6"
    >
      {blockingKeys.length > 0 ? (
        <div
          data-testid="intake-submission-blocked"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          Case submission is blocked:{" "}
          <span data-testid="intake-blocking-banner">{blockingKeys.length}</span>{" "}
          eligibility-critical field
          {blockingKeys.length === 1 ? " is" : "s are"} still unconfirmed.{" "}
          {pending} of {fields.length} extracted field
          {fields.length === 1 ? "" : "s"} await a human decision.
        </div>
      ) : (
        <div
          data-testid="intake-submission-ready"
          className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          All eligibility-critical fields are confirmed. {pending} of{" "}
          {fields.length} extracted field
          {fields.length === 1 ? "" : "s"} still await a human decision before the
          packet leaves the desk.
        </div>
      )}

      <ul data-testid="intake-fields" className="mt-4 space-y-3">
        {fields.map((field) => {
          const editing = editingKey === field.fieldKey;
          return (
            <li
              key={field.id}
              data-testid={`intake-field-${field.fieldKey}`}
              className="rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {field.label}
                  </p>
                  <p
                    data-testid={`intake-field-value-${field.fieldKey}`}
                    className="mt-1 text-sm text-slate-700"
                  >
                    {field.value}
                  </p>
                </div>
                <span
                  data-testid={`intake-field-status-${field.fieldKey}`}
                  className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  {field.status}
                </span>
              </div>

              <dl className="mt-3 grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
                <div>
                  <dt className="font-semibold uppercase tracking-wide">
                    Confidence
                  </dt>
                  <dd data-testid={`intake-field-confidence-${field.fieldKey}`}>
                    {Math.round(field.confidence * 100)}%
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold uppercase tracking-wide">
                    Source span
                  </dt>
                  <dd data-testid={`intake-field-span-${field.fieldKey}`}>
                    {field.sourceSpan.speaker} {field.sourceSpan.startMs}–
                    {field.sourceSpan.endMs} ms
                  </dd>
                </div>
              </dl>

              {editing ? (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    data-testid={`intake-value-${field.fieldKey}`}
                    value={draftValue}
                    onChange={(event) => setDraftValue(event.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                  <button
                    type="button"
                    data-testid={`intake-save-${field.fieldKey}`}
                    onClick={() => saveCorrection(field)}
                    className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={stopEditing}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              ) : null}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {field.status === "unconfirmed" ? (
                  <button
                    type="button"
                    data-testid={`intake-confirm-${field.fieldKey}`}
                    onClick={() => confirmField(field)}
                    className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-medium text-white"
                  >
                    Confirm
                  </button>
                ) : null}
                {!editing ? (
                  <button
                    type="button"
                    data-testid={`intake-correct-${field.fieldKey}`}
                    onClick={() => startEditing(field)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700"
                  >
                    Correct
                  </button>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
