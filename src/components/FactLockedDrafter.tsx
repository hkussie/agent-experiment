"use client";

import { useCallback, useMemo, useState } from "react";
import {
  applyReviewerStatus,
  getSegments,
  type ClaimType,
  type ReviewerStatus,
  type StatementSegment,
} from "@/lib/evidence";

const CLAIM_LABEL: Record<ClaimType, string> = {
  fact: "Fact",
  inference: "Inference",
  advocacy: "Advocacy",
};

const CLAIM_STYLE: Record<ClaimType, string> = {
  fact: "border-emerald-200 bg-emerald-50 text-emerald-800",
  inference: "border-amber-200 bg-amber-50 text-amber-800",
  advocacy: "border-indigo-200 bg-indigo-50 text-indigo-800",
};

const STATUS_STYLE: Record<ReviewerStatus, string> = {
  pending: "text-slate-500",
  confirmed: "text-emerald-700",
  edited: "text-indigo-700",
};

const FILTERS: { id: "all" | ClaimType; label: string }[] = [
  { id: "all", label: "All sentences" },
  { id: "fact", label: "Facts" },
  { id: "inference", label: "Inferences" },
  { id: "advocacy", label: "Advocacy" },
];

function isUncitedFact(segment: StatementSegment): boolean {
  return segment.claimType === "fact" && segment.sourceSpans.length === 0;
}

export default function FactLockedDrafter({
  caseId,
  segments: initialSegments,
}: {
  caseId: string;
  segments?: StatementSegment[];
}) {
  const [segments, setSegments] = useState<StatementSegment[]>(
    () => initialSegments ?? getSegments(caseId),
  );
  const [filter, setFilter] = useState<"all" | ClaimType>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState("");

  const sync = useCallback(
    (id: string, status: ReviewerStatus, text?: string) => {
      applyReviewerStatus(id, status, text);
      setSegments(getSegments(caseId));
      setEditingId(null);
    },
    [caseId],
  );

  const visible = useMemo(
    () => segments.filter((s) => filter === "all" || s.claimType === filter),
    [segments, filter],
  );
  const uncited = segments.filter(isUncitedFact).length;
  const reviewed = segments.filter(
    (s) => s.reviewerStatus === "confirmed" || s.reviewerStatus === "edited",
  ).length;

  return (
    <section
      data-testid="fact-locked-drafter"
      className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Fact-locked narrative drafter</h2>
          <p className="mt-1 max-w-xl text-sm text-slate-600">
            Every factual sentence must quote or cite a source span. Uncited facts are blocked
            from confirmation and never reach the exported narrative.
          </p>
        </div>
        <div
          data-testid="ledger-progress"
          className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700"
        >
          <span className="font-semibold text-slate-900">{reviewed}</span> / {segments.length}{" "}
          sentences reviewed
          {uncited > 0 && (
            <span
              data-testid="uncited-fact-count"
              className="ml-2 rounded bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700"
            >
              {uncited} uncited fact{uncited === 1 ? "" : "s"}
            </span>
          )}
        </div>
      </header>

      <div data-testid="ledger-filters" className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            data-testid={`ledger-filter-${f.id}`}
            onClick={() => setFilter(f.id)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${
              filter === f.id
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-300 bg-white text-slate-700"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ol className="mt-4 space-y-3">
        {visible.map((seg) => {
          const uncitedSeg = isUncitedFact(seg);
          const editing = editingId === seg.id;
          return (
            <li
              key={seg.id}
              data-testid={`segment-${seg.id}`}
              className="rounded-lg border border-slate-200 p-4"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  data-testid={`segment-claim-type-${seg.id}`}
                  className={`rounded border px-2 py-0.5 text-xs font-semibold ${CLAIM_STYLE[seg.claimType]}`}
                >
                  {CLAIM_LABEL[seg.claimType]}
                </span>
                <span
                  data-testid={`segment-status-${seg.id}`}
                  className={`text-xs font-medium ${STATUS_STYLE[seg.reviewerStatus]}`}
                >
                  {seg.reviewerStatus}
                </span>
                {uncitedSeg && (
                  <span
                    data-testid={`segment-flag-${seg.id}`}
                    className="rounded bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700"
                  >
                    uncited — blocked
                  </span>
                )}
              </div>

              {editing ? (
                <div className="mt-3">
                  <textarea
                    data-testid={`segment-editor-${seg.id}`}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    rows={3}
                    className="w-full rounded border border-slate-300 p-2 text-sm text-slate-800"
                  />
                  <div className="mt-2 flex gap-2">
                    <button
                      data-testid={`save-segment-${seg.id}`}
                      onClick={() =>
                        sync(
                          seg.id,
                          draftText.trim() === seg.text ? "confirmed" : "edited",
                          draftText,
                        )
                      }
                      className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Save revision
                    </button>
                    <button
                      data-testid={`cancel-segment-${seg.id}`}
                      onClick={() => setEditingId(null)}
                      className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <p data-testid={`segment-text-${seg.id}`} className="mt-2 text-sm text-slate-800">
                  {seg.text}
                </p>
              )}

              <div
                data-testid={`segment-citations-${seg.id}`}
                className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500"
              >
                {seg.sourceSpans.length === 0 ? (
                  <span>No source span attached</span>
                ) : (
                  seg.sourceSpans.map((span) => (
                    <span
                      key={`${span.documentId}-${span.startChar}`}
                      className="rounded bg-slate-100 px-2 py-0.5 font-mono"
                    >
                      {span.documentId}:{span.startChar}–{span.endChar}
                    </span>
                  ))
                )}
              </div>

              {!editing && (
                <div className="mt-3 flex gap-2">
                  <button
                    data-testid={`confirm-segment-${seg.id}`}
                    disabled={uncitedSeg || seg.reviewerStatus === "confirmed"}
                    onClick={() => sync(seg.id, "confirmed")}
                    className="rounded bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    Confirm
                  </button>
                  <button
                    data-testid={`edit-segment-${seg.id}`}
                    onClick={() => {
                      setEditingId(seg.id);
                      setDraftText(seg.text);
                    }}
                    className="rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    Edit
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {visible.length === 0 && (
        <p data-testid="ledger-empty" className="mt-4 text-sm text-slate-500">
          No sentences match this filter.
        </p>
      )}

      <p
        data-testid="ledger-human-in-loop"
        className="mt-5 border-t border-slate-200 pt-4 text-xs text-slate-500"
      >
        Drafts are proposals. Nothing is filed or submitted automatically — a reviewer confirms
        each sentence, and every status change is appended to the immutable review log.
      </p>
    </section>
  );
}
