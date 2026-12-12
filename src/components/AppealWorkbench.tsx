"use client";

import Link from "next/link";
import { useState } from "react";
import { generateAppealDraft, saveDraft } from "@/lib/denials";
import type { AppealDraft, Denial, PayerPolicy } from "@/lib/denials";

type Props = {
  denial: Denial;
  policies: PayerPolicy[];
  actorId: string | null;
  caseHref: string;
  caseTitle: string;
};

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export default function AppealWorkbench({ denial, policies, actorId, caseHref, caseTitle }: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [draft, setDraft] = useState<AppealDraft | null>(null);
  const [busy, setBusy] = useState<"idle" | "drafting" | "saving">("idle");
  const [note, setNote] = useState<string | null>(null);

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  async function onGenerate() {
    setBusy("drafting");
    setNote(null);
    try {
      const result = await generateAppealDraft(
        denial,
        policies.filter((p) => selected.includes(p.id)),
      );
      setDraft(result);
    } catch {
      setNote("Draft generation failed. Nothing was submitted.");
    } finally {
      setBusy("idle");
    }
  }

  async function onApprove() {
    if (!draft) return;
    if (!actorId) {
      setNote("Auth required — approving writes an audit record and needs a signed-in specialist.");
      return;
    }
    setBusy("saving");
    try {
      const saved = await saveDraft({
        denialId: draft.denialId,
        body: draft.body,
        model: draft.model,
        promptVersion: draft.promptVersion,
        status: "approved",
      });
      setDraft(saved);
      setNote("Approved for the filing queue. A human files it; nothing is sent automatically.");
    } catch {
      setNote("Could not record the approval.");
    } finally {
      setBusy("idle");
    }
  }

  return (
    <section data-testid="appeal-workbench" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <header className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-slate-500">
              {money(denial.deniedCents)} of {money(denial.billedCents)} denied
            </span>
          </div>
          <h1 className="mt-3 text-xl font-semibold text-slate-900">
            {denial.payerId} denial · {denial.id}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Linked case: <Link className="underline" href={caseHref}>{caseTitle}</Link> · received {denial.receivedAt}
          </p>
        </header>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Payer policy evidence</h2>
          <ul className="mt-3 space-y-2">
            {policies.map((p) => (
              <li key={p.id} className="rounded border border-slate-100 p-3 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-slate-500">
                    {p.payerId} v{p.version} · eff. {p.effectiveFrom}
                  </span>
                  <button
                    type="button"
                    data-testid={`evidence-attach-${p.id}`}
                    onClick={() => toggle(p.id)}
                    className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50"
                  >
                    {selected.includes(p.id) ? "Attached" : "Attach"}
                  </button>
                </div>
                <p className="mt-1 text-slate-600">{p.bodyText}</p>
              </li>
            ))}
          </ul>
        </div>

        <div data-testid="draft-pane" className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900">Appeal draft</h2>
            <button
              type="button"
              data-testid="generate-appeal-draft"
              onClick={onGenerate}
              disabled={busy !== "idle"}
              className="rounded bg-slate-900 px-3 py-1.5 text-sm text-white disabled:opacity-50"
            >
              {busy === "drafting" ? "Drafting…" : "Draft appeal"}
            </button>
          </div>
          {draft ? (
            <div data-testid="draft-output" className="mt-3">
              <h3 data-testid="draft-headline" className="text-sm font-semibold text-slate-900">
                Appeal draft — {denial.payerName} · CARC {denial.carcCode}
              </h3>
              <p data-testid="draft-body" className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                {draft.body}
              </p>
              <p className="mt-3 font-mono text-[11px] text-slate-400">
                {draft.model} · prompt {draft.promptVersion} · rev {draft.revision} · {draft.status}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No draft yet. Attach policy evidence, then draft.</p>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="approve-appeal"
              onClick={onApprove}
              disabled={!draft || busy !== "idle"}
              className="rounded bg-emerald-700 px-3 py-1.5 text-sm text-white disabled:opacity-50"
            >
              Approve for filing
            </button>
            <span data-testid="appeal-status" className="text-xs text-slate-500">
              {note ?? (actorId ? `Signed in as ${actorId}` : "No session")}
            </span>
          </div>
        </div>
      </div>

      <aside data-testid="hil-notice" className="h-fit rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
        <p className="font-semibold text-slate-900">Human in the loop</p>
        <p className="mt-2">
          Drafts are proposals grounded in versioned payer policy rows. Approving records an intent to file —
          it never transmits to a payer. A specialist reviews and files every appeal by hand.
        </p>
      </aside>
    </section>
  );
}
