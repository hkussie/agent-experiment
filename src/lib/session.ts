/**
 * Fake session helper — AUTH REQUIRED.
 *
 * This module is the single seam where identity enters the app. Today it returns a
 * hard-coded demo session so multi-tenant behaviour can be exercised end to end.
 * It is deliberately synchronous and dependency-free so both server components and
 * client islands can call it.
 *
 * Future storage shape (documented, not implemented here):
 *   orgs(id, name, plan, created_at)
 *   reviewers(id, org_id, email, display_name, role)
 *   sessions(id, reviewer_id, org_id, issued_at, expires_at)   -- replaced by the
 *                                                              -- auth provider's tables
 * Migration: swap `getSession()` for the provider's session lookup, enforce org
 * scoping in middleware, and add Postgres row-level security policies of the form
 * `USING (org_id = current_setting('app.org_id')::text)` on every tenant table
 * (outcomes, template_versions). No real auth provider ships in the scaffold.
 */

export type ReviewerRole = "owner" | "analyst" | "viewer";

export type Session = {
  orgId: string;
  orgName: string;
  reviewerId: string;
  reviewerName: string;
  role: ReviewerRole;
};

export type Org = { id: string; name: string };

/** Seed orgs. Future storage: `orgs` table behind this export. */
export const ORGS: Org[] = [
  { id: "org-northstar", name: "Northstar Appeals Group" },
  { id: "org-riverbend", name: "Riverbend Revenue Cycle" },
];

export type Reviewer = {
  id: string;
  orgId: string;
  displayName: string;
  role: ReviewerRole;
};

/** Seed reviewers. Future storage: `reviewers` table behind this export. */
export const REVIEWERS: Reviewer[] = [
  {
    id: "rev-nadia",
    orgId: "org-northstar",
    displayName: "Nadia Whitfield",
    role: "owner",
  },
  {
    id: "rev-tomas",
    orgId: "org-riverbend",
    displayName: "Tomas Ruiz",
    role: "analyst",
  },
];

const DEFAULT_REVIEWER_ID = "rev-nadia";

/**
 * Returns the active session. Replace the body with the auth provider lookup.
 * Until then: deterministic, always the same demo reviewer.
 */
export function getSession(): Session {
  const reviewer =
    REVIEWERS.find((r) => r.id === DEFAULT_REVIEWER_ID) ?? REVIEWERS[0];
  const org = ORGS.find((o) => o.id === reviewer.orgId) ?? ORGS[0];
  return {
    orgId: org.id,
    orgName: org.name,
    reviewerId: reviewer.id,
    reviewerName: reviewer.displayName,
    role: reviewer.role,
  };
}

/** Tenancy guard used by every read/write path in lib/outcomes.ts. */
export function assertSameOrg(orgId: string, session: Session = getSession()): void {
  if (orgId !== session.orgId) {
    throw new Error("Cross-org access denied: session is not scoped to this org");
  }
}

/** Filters tenant rows down to the session's org (mirrors future RLS). */
export function scopedByOrg<T extends { orgId: string }>(
  rows: T[],
  session: Session = getSession(),
): T[] {
  return rows.filter((row) => row.orgId === session.orgId);
}

/** Write guard: tenant rows minted in code always carry the session org. */
export function withSessionOrg<T extends { orgId: string }>(
  row: Omit<T, "orgId">,
  session: Session = getSession(),
): T {
  return { ...row, orgId: session.orgId } as T;
}
