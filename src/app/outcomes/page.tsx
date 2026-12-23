import { getSession } from "../../lib/session";
import {
  listCases,
  listOutcomes,
  listTemplateVersions,
} from "../../lib/outcomes";
import OutcomesLedger from "./outcomes-ledger";

export default function OutcomesPage() {
  const session = getSession();

  return (
    <main data-testid="outcomes-page">
      <h1>Outcomes ledger</h1>
      <p>
        Signed in as <span data-testid="session-org">{session.orgName}</span>
      </p>
      <OutcomesLedger
        session={session}
        initialOutcomes={listOutcomes(session)}
        cases={listCases(session)}
        templateVersions={listTemplateVersions(session)}
      />
    </main>
  );
}
