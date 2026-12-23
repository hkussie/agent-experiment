import { TEMPLATES } from "./data";
import { getSession, scopedByOrg, withSessionOrg } from "./session";

export type OutcomeDecision = "approved" | "denied" | "partial";

export type TemplateVersion = {
  id: string;
  templateId: string;
  version: string;
  name: string;
};

export type Outcome = {
  id: string;
  orgId: string;
  templateVersionId: string;
  decision: OutcomeDecision;
  denialCode: string;
  reviewerId: string;
  reviewerName: string;
  loggedAt: string;
  notes: string;
};

export const TEMPLATE_VERSIONS: TemplateVersion[] = TEMPLATES.map((template) => ({
  id: `${template.id}-v1`,
  templateId: template.id,
  version: "1.0",
  name: `${template.name} v1.0`,
}));

const session = getSession();

export const SEEDED_OUTCOMES: Outcome[] = [
  {
    id: "outcome-2001",
    orgId: session.orgId,
    templateVersionId: TEMPLATE_VERSIONS[0].id,
    decision: "approved",
    denialCode: "N/A",
    reviewerId: session.reviewerId,
    reviewerName: session.reviewerName,
    loggedAt: "2026-12-01T09:15:00.000Z",
    notes: "",
  },
  {
    id: "outcome-2002",
    orgId: session.orgId,
    templateVersionId: TEMPLATE_VERSIONS[1].id,
    decision: "denied",
    denialCode: "CO-197",
    reviewerId: session.reviewerId,
    reviewerName: session.reviewerName,
    loggedAt: "2026-12-02T14:40:00.000Z",
    notes: "",
  },
  {
    id: "outcome-2003",
    orgId: session.orgId,
    templateVersionId: TEMPLATE_VERSIONS[2].id,
    decision: "approved",
    denialCode: "N/A",
    reviewerId: session.reviewerId,
    reviewerName: session.reviewerName,
    loggedAt: "2026-12-03T11:05:00.000Z",
    notes: "",
  },
  {
    id: "outcome-2004",
    orgId: session.orgId,
    templateVersionId: TEMPLATE_VERSIONS[3].id,
    decision: "partial",
    denialCode: "PR-12",
    reviewerId: session.reviewerId,
    reviewerName: session.reviewerName,
    loggedAt: "2026-12-04T16:25:00.000Z",
    notes: "",
  },
];

export const OUTCOMES = SEEDED_OUTCOMES;

export type WinRateSummary = {
  version: TemplateVersion;
  approved: number;
  total: number;
  rate: number;
};

export function summariseWinRates(
  outcomes: Outcome[],
  versions: TemplateVersion[] = TEMPLATE_VERSIONS,
): WinRateSummary[] {
  return versions.map((version) => {
    const relevant = outcomes.filter((outcome) => outcome.templateVersionId === version.id);
    const approved = relevant.filter((outcome) => outcome.decision === "approved").length;
    return {
      version,
      approved,
      total: relevant.length,
      rate: relevant.length === 0 ? 0 : approved / relevant.length,
    };
  });
}

export function outcomesForSession(): Outcome[] {
  return scopedByOrg(SEEDED_OUTCOMES);
}

export function createOutcome(input: {
  templateVersionId: string;
  decision: OutcomeDecision;
  denialCode: string;
  notes: string;
}): Outcome {
  const current = getSession();
  return withSessionOrg<Outcome>({
    id: `outcome-${Date.now()}`,
    templateVersionId: input.templateVersionId,
    decision: input.decision,
    denialCode: input.denialCode,
    reviewerId: current.reviewerId,
    reviewerName: current.reviewerName,
    loggedAt: new Date().toISOString(),
    notes: input.notes,
  });
}
