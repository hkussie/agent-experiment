import { test, expect, type Page } from "@playwright/test";

/**
 * Filing Runner — per-step human approval gate.
 *
 * Invariant under test: approving a step records an approval row only. Nothing
 * in this console executes a portal action, and steps gate one at a time.
 */

const RUN_PRIMARY = "run-2001"; // case-1042 / county-snap-portal
const RUN_BLOCKED = "run-2003"; // insurer-appeal-portal, seed status "blocked"

const STEP_PRIMARY_1 = "step-2001-1";
const STEP_PRIMARY_2 = "step-2001-2";
const STEP_PRIMARY_3 = "step-2001-3";

async function approveStep(page: Page, stepId: string) {
  const button = page.getByTestId(`approve-step-${stepId}`);
  await expect(button).toBeVisible();
  await expect(button).toBeEnabled();
  await button.click();
  await expect(page.getByTestId(`step-status-${stepId}`)).toContainText("approved");
}

test.beforeEach(async ({ page }) => {
  await page.goto("/filings");
  await expect(page.getByTestId("filings-page")).toBeVisible();
});

test("approval queue page renders with the human-in-the-loop gate notice", async ({ page }) => {
  await expect(page.getByTestId("filings-approval-gate-notice")).toBeVisible();
  await expect(page.getByTestId("filings-approval-gate-notice")).toContainText(/executed/i);

  await expect(page.getByTestId("filing-approval-queue")).toBeVisible();

  await expect(page.getByTestId("filings-run-count")).toHaveText(/^\d+$/);
  await expect(page.getByTestId("filings-pending-step-count")).toHaveText(/^\d+$/);
  await expect(page.getByTestId("filings-session-actor")).toBeVisible();
  await expect(page.getByTestId("filings-session-role")).toBeVisible();
});

test("fake session identifies the approving reviewer", async ({ page }) => {
  const reviewer = page.getByTestId("filing-reviewer");
  await expect(reviewer).toBeVisible();
  await expect(reviewer).not.toHaveText("");
});

test("queued runs expose their steps and per-run progress", async ({ page }) => {
  await expect(page.getByTestId(`filing-run-${RUN_PRIMARY}`)).toBeVisible();
  await expect(page.getByTestId(`run-status-${RUN_PRIMARY}`)).toBeVisible();

  for (const stepId of [STEP_PRIMARY_1, STEP_PRIMARY_2, STEP_PRIMARY_3]) {
    await expect(page.getByTestId(`filing-step-${stepId}`)).toBeVisible();
    await expect(page.getByTestId(`step-status-${stepId}`)).toContainText("pending_approval");
    await expect(page.getByTestId(`approve-step-${stepId}`)).toBeEnabled();
  }

  await expect(page.getByTestId(`run-progress-${RUN_PRIMARY}`)).toHaveText(/^0\/\d+ approved$/);
});

test("approving one step records the approval and leaves the next step gated", async ({ page }) => {
  const progress = page.getByTestId(`run-progress-${RUN_PRIMARY}`);

  await approveStep(page, STEP_PRIMARY_1);

  // Only the approved step flips; later steps stay pending.
  await expect(page.getByTestId(`step-status-${STEP_PRIMARY_1}`)).toContainText("approved");
  await expect(page.getByTestId(`step-status-${STEP_PRIMARY_2}`)).toContainText("pending_approval");
  await expect(page.getByTestId(`step-status-${STEP_PRIMARY_3}`)).toContainText("pending_approval");

  // Progress reflects exactly one approval, and the approved step cannot be re-approved.
  await expect(progress).toHaveText(/^1\/\d+ approved$/);
  await expect(page.getByTestId(`approve-step-${STEP_PRIMARY_1}`)).toBeDisabled();
  await expect(page.getByTestId(`approve-step-${STEP_PRIMARY_2}`)).toBeEnabled();
});

test("steps are approved strictly one at a time", async ({ page }) => {
  const progress = page.getByTestId(`run-progress-${RUN_PRIMARY}`);

  await approveStep(page, STEP_PRIMARY_1);
  await expect(progress).toHaveText(/^1\/\d+ approved$/);

  await expect(page.getByTestId(`approve-step-${STEP_PRIMARY_2}`)).toBeEnabled();
  await approveStep(page, STEP_PRIMARY_2);
  await expect(progress).toHaveText(/^2\/\d+ approved$/);

  await expect(page.getByTestId(`step-status-${STEP_PRIMARY_3}`)).toContainText("pending_approval");
  await expect(page.getByTestId(`approve-step-${STEP_PRIMARY_3}`)).toBeEnabled();
});

test("other runs are unaffected by approvals on the first run", async ({ page }) => {
  const otherProgress = page.getByTestId(`run-progress-${RUN_BLOCKED}`);
  await expect(otherProgress).toBeVisible();
  const before = await otherProgress.textContent();

  await approveStep(page, STEP_PRIMARY_1);

  await expect(page.getByTestId(`run-progress-${RUN_PRIMARY}`)).toHaveText(/^1\/\d+ approved$/);
  await expect(otherProgress).toHaveText(before ?? /approved/);
});

test("blocked run is surfaced as blocked", async ({ page }) => {
  await expect(page.getByTestId(`filing-run-${RUN_BLOCKED}`)).toBeVisible();
  await expect(page.getByTestId(`run-status-${RUN_BLOCKED}`)).toContainText("blocked");
});

test("queue links back to the case list", async ({ page }) => {
  await page.getByTestId("filings-back-to-cases").click();
  await expect(page.getByTestId("cases-page")).toBeVisible();
});
