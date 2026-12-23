"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  buildOutcome,
  computeWinRates,
  validateOutcomeInput,
  type CaseRecord,
  type Outcome,
  type TemplateVersion,
} from "../../lib/outcomes";
import type { Session } from "../../lib/session";

type Props = {
  session: Session;
  initialOutcomes: Outcome[];
  cases: CaseRecord[];
  templateVersions: TemplateVersion[];
};

export default function OutcomesLedger({
  session,
  initialOutcomes,
  cases,
  templateVersions,
}: Props) {
  const [outcomes, setOutcomes] = useState<Outcome[]>(initialOutcomes);
  const [caseId, setCaseId] = useState("");
  const [templateVersionId, setTemplateVersionId] = useState("");
  const [decision, setDecision] = useState("");
  const [error, setError] = useState<string | null>(null);

  const winRates = useMemo(
    () => computeWinRates(outcomes, templateVersions),
    [outcomes, templateVersions],
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const input = { caseId, templateVersionId, decision };
    const message = validateOutcomeInput(input);
    if (message) {
      setError(message);
      return;
    }
    setError(null);
    setOutcomes((previous) => [...previous, buildOutcome(input, session, previous)]);
    setCaseId("");
    setTemplateVersionId("");
    setDecision("");
  }

  return (
    <section>
      <p>
        Outcomes logged:{" "}
        <span data-testid="outcome-count">{outcomes.length}</span>
      </p>

      <form onSubmit={handleSubmit} aria-label="Log outcome">
        <label>
          Case
          <select
            data-testid="outcome-case"
            value={caseId}
            onChange={(event) => setCaseId(event.target.value)}
          >
            <option value="">Select a case</option>
            {cases.map((record) => (
              <option key={record.id} value={record.id}>
                {record.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          Template version
          <select
            data-testid="outcome-template-version"
            value={templateVersionId}
            onChange={(event) => setTemplateVersionId(event.target.value)}
          >
            <option value="">Select a template version</option>
            {templateVersions.map((templateVersion) => (
              <option key={templateVersion.id} value={templateVersion.id}>
                {`${templateVersion.templateName} v${templateVersion.version}`}
              </option>
            ))}
          </select>
        </label>

        <label>
          Decision
          <select
            data-testid="outcome-decision"
            value={decision}
            onChange={(event) => setDecision(event.target.value)}
          >
            <option value="">Select a decision</option>
            <option value="won">Won</option>
            <option value="lost">Lost</option>
          </select>
        </label>

        <button type="submit" data-testid="outcome-submit">
          Log outcome
        </button>

        {error ? (
          <p role="alert" data-testid="outcome-error">
            <span data-testid="validation-error">{error}</span>
          </p>
        ) : null}
      </form>

      <h2>Win rate by template version</h2>
      <table data-testid="win-rate-table">
        <thead>
          <tr>
            <th scope="col">Template</th>
            <th scope="col">Wins</th>
            <th scope="col">Losses</th>
            <th scope="col">Win rate</th>
          </tr>
        </thead>
        <tbody>
          {winRates.map((row) => (
            <tr
              key={row.templateVersionId}
              data-testid={`win-rate-row-${row.templateVersionId}`}
            >
              <td>{`${row.templateName} v${row.version}`}</td>
              <td data-testid={`win-rate-wins-${row.templateVersionId}`}>
                {row.wins}
              </td>
              <td data-testid={`win-rate-losses-${row.templateVersionId}`}>
                {row.losses}
              </td>
              <td data-testid={`win-rate-value-${row.templateVersionId}`}>
                {row.winRate === null ? "—" : `${Math.round(row.winRate * 100)}%`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Audit trail</h2>
      <ul>
        {outcomes.map((outcome) => (
          <li key={outcome.id} data-testid={`outcome-row-${outcome.id}`}>
            <span data-testid={`outcome-case-${outcome.id}`}>
              {cases.find((record) => record.id === outcome.caseId)?.label ??
                outcome.caseId}
            </span>
            <span data-testid={`outcome-template-version-${outcome.id}`}>
              {outcome.templateVersionId}
            </span>
            <span data-testid={`outcome-decision-${outcome.id}`}>
              {outcome.decision}
            </span>
            <span data-testid={`outcome-reviewer-${outcome.id}`}>
              {outcome.reviewerName}
            </span>
            <span data-testid={`outcome-logged-at-${outcome.id}`}>
              {outcome.loggedAt}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
