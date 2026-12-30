"use client";

import { useMemo, useState } from "react";
import { editDistance, editShare } from "@/lib/diff";

type RubricCriterion = {
  id: string;
  label: string;
  detail: string;
};

type Revision = {
  id: string;
  index: number;
  text: string;
  distance: number;
  share: number;
};

const RUBRIC: RubricCriterion[] = [
  {
    id: "issue",
    label: "Issue framing",
    detail: "State the legal question in one sentence.",
  },
  {
    id: "rule",
    label: "Rule accuracy",
    detail: "Name the governing rule and its source.",
  },
  {
    id: "application",
    label: "Application to facts",
    detail: "Tie each record fact to an element of the rule.",
  },
  {
    id: "counter",
    label: "Counter-argument",
    detail: "Address the strongest opposing reading.",
  },
  {
    id: "citations",
    label: "Citation discipline",
    detail: "Pinpoint every authority; flag anything unverified.",
  },
  {
    id: "register",
    label: "Professional register",
    detail: "Plain, formal prose with no AI filler.",
  },
];

const AI_TELLS: { pattern: RegExp; message: string }[] = [
  { pattern: /\bdelve\b/i, message: "“delve” is an AI tell — write “examine”." },
  { pattern: /\btapestry\b/i, message: "“tapestry” is an AI tell — cut it." },
  {
    pattern: /it is important to note/i,
    message: "“It is important to note” adds nothing — delete it.",
  },
  {
    pattern: /in conclusion/i,
    message: "“In conclusion” is filler — lead with the holding instead.",
  },
  {
    pattern: /\bmultifaceted\b/i,
    message: "“multifaceted” is vague — name the competing interests.",
  },
];

const BASE_DRAFT = [
  "MEMORANDUM",
  "",
  "Issue: Whether the notice served on 3 March satisfies the contractual deadline.",
  "",
  "Rule: A notice is effective when it is delivered to the address named in the contract.",
  "",
  "Facts: The client sent the notice by courier on 3 March; the counterparty says it arrived on 6 March.",
  "",
  "Application: We need to delve into the delivery records before asserting a date.",
  "",
  "It is important to note that the courier log is incomplete.",
  "",
  "Holding: Hold the deadline analysis until the courier record is disclosed.",
].join("\n");

function critiqueDraft(text: string): string[] {
  const issues: string[] = [];
  for (const tell of AI_TELLS) {
    if (tell.pattern.test(text)) issues.push(tell.message);
  }
  if (!/\bissue\b/i.test(text)) {
    issues.push("Open with a one-sentence issue statement.");
  }
  if (!/\brule\b/i.test(text)) {
    issues.push("State the governing rule before applying it.");
  }
  if (!/\bfacts?\b/i.test(text)) {
    issues.push("Anchor the analysis in the record facts.");
  }
  return issues;
}

function scoreDraft(text: string): number {
  const penalty = critiqueDraft(text).length * 9;
  return Math.max(0, Math.min(100, 100 - penalty));
}

export default function RegisterGuard() {
  const [baseDraft, setBaseDraft] = useState<string>("");
  const [draft, setDraft] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<Revision[]>([]);

  const issues = useMemo(() => (draft === null ? [] : critiqueDraft(draft)), [draft]);
  const score = useMemo(() => (draft === null ? 0 : scoreDraft(draft)), [draft]);
  const liveDistance = useMemo(
    () => (draft === null ? 0 : editDistance(baseDraft, draft)),
    [baseDraft, draft],
  );
  const liveShare = useMemo(
    () => (draft === null ? 0 : editShare(baseDraft, draft)),
    [baseDraft, draft],
  );

  const generateDraft = (): void => {
    setBaseDraft(BASE_DRAFT);
    setDraft(BASE_DRAFT);
  };

  const saveRevision = (): void => {
    if (draft === null) return;
    const previous =
      revisions.length > 0 ? revisions[revisions.length - 1].text : baseDraft;
    const distance = editDistance(previous, draft);
    const share = editShare(previous, draft);
    setRevisions((current) => [
      ...current,
      {
        id: `rev-${current.length + 1}`,
        index: current.length + 1,
        text: draft,
        distance,
        share,
      },
    ]);
  };

  return (
    <section data-testid="register-guard" aria-label="Register Guard">
      <h2>Register Guard</h2>
      <p data-testid="register-guard-advisory">
        Advisory only. Nothing here submits, files or serves the document — a
        person reviews every critique before anything leaves the building.
      </p>

      <div data-testid="rubric">
        <h3>Document-type rubric</h3>
        <ul data-testid="rubric-list">
          {RUBRIC.map((criterion) => (
            <li key={criterion.id} data-testid="rubric-item">
              <strong>{criterion.label}</strong>
              <span> — {criterion.detail}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <button type="button" data-testid="generate-draft" onClick={generateDraft}>
          Generate draft
        </button>
      </div>

      {draft !== null && (
        <div data-testid="draft-panel">
          <h3>Draft under review</h3>
          <textarea
            data-testid="draft-editor"
            aria-label="Draft"
            value={draft}
            rows={12}
            style={{ width: "100%" }}
            onChange={(event) => setDraft(event.target.value)}
          />

          <dl>
            <dt>Edit distance from the model draft</dt>
            <dd data-testid="edit-distance">{liveDistance}</dd>
            <dt>Rewrite share</dt>
            <dd data-testid="edit-share">{liveShare.toFixed(2)}</dd>
          </dl>

          <section data-testid="critique">
            <h3>Rubric critique</h3>
            <p data-testid="rubric-score-label">
              Rubric score: <span data-testid="rubric-score">{score}</span>/100
            </p>
            <ul data-testid="critique-list">
              {issues.length === 0 ? (
                <li data-testid="critique-item">
                  No rubric issues detected in this draft.
                </li>
              ) : (
                issues.map((issue) => (
                  <li key={issue} data-testid="critique-item">
                    {issue}
                  </li>
                ))
              )}
            </ul>
            <p data-testid="critique-note">
              The critique is advisory and never offers a submit path.
            </p>
          </section>

          <button type="button" data-testid="save-revision" onClick={saveRevision}>
            Save revision
          </button>
        </div>
      )}

      <div data-testid="revision-memory">
        <h3>Revision memory</h3>
        <p data-testid="revision-count">{revisions.length} revision(s)</p>
        <ol data-testid="revision-list">
          {revisions.map((revision) => (
            <li key={revision.id} data-testid="revision-item" data-index={revision.index}>
              Revision {revision.index} · edit distance {revision.distance} · share{" "}
              {revision.share.toFixed(2)}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
