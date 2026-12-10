"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { TEMPLATES } from "@/lib/data";

type CheckStatus = "pass" | "fail" | "skip";
type CheckView = { key: string; label: string; status: CheckStatus; detail: string };
type Outcome = { status: "ready" | "blocked"; checks: CheckView[] };
type FormState = {
  templateId: string;
  photoWidthPx: string;
  photoHeightPx: string;
  fileBytes: string;
  editionDate: string;
  signaturePage: string;
  feeCents: string;
};

const STATUS_TEXT: Record<CheckStatus, string> = {
  pass: "Pass",
  fail: "Needs fix",
  skip: "Not applicable",
};

const NUMBER_FIELDS: { key: Exclude<keyof FormState, "templateId" | "editionDate">; label: string; testId: string }[] = [
  { key: "photoWidthPx", label: "Photo width (px)", testId: "preflight-photo-width" },
  { key: "photoHeightPx", label: "Photo height (px)", testId: "preflight-photo-height" },
  { key: "fileBytes", label: "File size (bytes)", testId: "preflight-file-bytes" },
  { key: "signaturePage", label: "Signature page index", testId: "preflight-signature-page" },
  { key: "feeCents", label: "Fee paid (cents)", testId: "preflight-fee-cents" },
];

function text(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0 ? value : fallback;
}

function toStatus(value: unknown): CheckStatus {
  if (value === true || value === "pass" || value === "passed" || value === "ok") return "pass";
  if (value === false || value === "fail" || value === "failed" || value === "blocked") return "fail";
  return "skip";
}

function toChecks(raw: unknown): CheckView[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, index) => {
    const row = (item ?? {}) as Record<string, unknown>;
    return {
      key: text(row.id ?? row.code ?? row.key, `check-${index}`),
      label: text(row.label ?? row.name ?? row.rule, `Constraint ${index + 1}`),
      status: toStatus(row.status ?? row.result ?? row.ok),
      detail: text(row.detail ?? row.message ?? row.reason, ""),
    };
  });
}

export default function PreflightPage() {
  const [form, setForm] = useState<FormState>({
    templateId: TEMPLATES[0]?.id ?? "",
    photoWidthPx: "600",
    photoHeightPx: "600",
    fileBytes: "240000",
    editionDate: "2025-01-01",
    signaturePage: "1",
    feeCents: "0",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const update = (key: keyof FormState, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setOutcome(null);
    try {
      const response = await fetch("/api/preflight", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          templateId: form.templateId,
          metadata: {
            photoWidthPx: Number(form.photoWidthPx),
            photoHeightPx: Number(form.photoHeightPx),
            fileBytes: Number(form.fileBytes),
            editionDate: form.editionDate,
            signaturePages: [Number(form.signaturePage)],
            feeCents: Number(form.feeCents),
          },
          fields: {},
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      if (!response.ok) {
        setError(text(payload.error ?? payload.message, `Preflight failed (${response.status})`));
        return;
      }
      const checks = toChecks(payload.checks);
      setOutcome({ status: checks.some((c) => c.status === "fail") ? "blocked" : "ready", checks });
    } catch {
      setError("Could not reach the preflight service.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main data-testid="preflight-page" className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Preflight checks</h1>
      <p className="mt-2 text-sm text-slate-600">
        Deterministic spec checks over form metadata. Advisory only — nothing is ever submitted to an
        agency portal.
      </p>

      <form onSubmit={handleSubmit} data-testid="preflight-form" className="mt-6 space-y-4">
        <label className="block text-sm font-medium">
          Template
          <select
            data-testid="preflight-template-select"
            className="mt-1 w-full rounded border px-3 py-2 font-normal"
            value={form.templateId}
            onChange={(event) => update("templateId", event.target.value)}
          >
            {TEMPLATES.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          {NUMBER_FIELDS.map((field) => (
            <label key={field.key} className="block text-sm font-medium">
              {field.label}
              <input
                data-testid={field.testId}
                className="mt-1 w-full rounded border px-3 py-2 font-normal"
                inputMode="numeric"
                value={form[field.key]}
                onChange={(event) => update(field.key, event.target.value)}
              />
            </label>
          ))}
          <label className="block text-sm font-medium">
            Form edition date
            <input
              type="date"
              data-testid="preflight-edition-date"
              className="mt-1 w-full rounded border px-3 py-2 font-normal"
              value={form.editionDate}
              onChange={(event) => update("editionDate", event.target.value)}
            />
          </label>
        </div>

        <button
          type="submit"
          data-testid="preflight-submit"
          disabled={busy}
          className="rounded bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
        >
          {busy ? "Running checks…" : "Run preflight"}
        </button>
      </form>

      {error ? (
        <p
          data-testid="preflight-error"
          className="mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}

      {outcome ? (
        <section data-testid="preflight-outcome" className="mt-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Outcome</h2>
            <span
              data-testid="preflight-status"
              className={
                outcome.status === "ready"
                  ? "rounded bg-green-100 px-2 py-1 text-sm font-medium text-green-800"
                  : "rounded bg-red-100 px-2 py-1 text-sm font-medium text-red-800"
              }
            >
              {outcome.status === "ready" ? "Ready" : "Blocked"}
            </span>
          </div>

          <ul className="space-y-2">
            {outcome.checks.map((check, index) => (
              <li
                key={`${check.key}-${index}`}
                data-testid={`preflight-check-${check.key}`}
                className="rounded border px-3 py-2"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">{check.label}</span>
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {STATUS_TEXT[check.status]}
                  </span>
                </div>
                {check.detail ? <p className="mt-1 text-sm text-slate-600">{check.detail}</p> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
