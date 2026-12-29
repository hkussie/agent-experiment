import { test, expect } from "@playwright/test";

/**
 * Approval-gated filing runner — surface only.
 *
 * These specs pin the two things this slice promises:
 *   1. Every field of the derived filing spec needs its own human approval.
 *   2. The submission can never leave "draft" in this scaffold — no automation
 *      is reachable from the client (invariant #1: drafts are proposals).
 */

const CASE_ID = "case-1042";
const FIELD_KEYS = ["applicant", "matter", "portal", "evidence"] as const;

test.describe("filing approval gate", () => {
  test("review screen renders one approval control per field, all unchecked, status draft", async ({
    page,
  }) => {
    await page.goto(`/cases/${CASE_ID}/submit`);

    const review = page.getByTestId("submit-review");
    await expect(review).toBeVisible();
    await expect(review).toHaveAttribute("data-case-id", CASE_ID);

    // Fake session helper stamps the reviewer (auth required before this is real).
    await expect(page.getByTestId("session-actor")).toHaveText("demo-analyst");

    // Nothing is approved yet.
    await expect(page.getByTestId("approval-progress")).toContainText("0/4 fields approved");

    await expect(page.getByTestId("field-approvals")).toBeVisible();
    await expect(page.getByTestId(/^field-row-/)).toHaveCount(FIELD_KEYS.length);

    for (const key of FIELD_KEYS) {
      await expect(page.getByTestId(`field-row-${key}`)).toBeVisible();
      const box = page.getByTestId(`approve-${key}`);
      await expect(box).toBeVisible();
      await expect(box).not.toBeChecked();
    }

    // Status starts — and stays — at draft.
    const status = page.getByTestId("submission-status");
    await expect(status).toBeVisible();
    await expect(status).toHaveAttribute("data-status", "draft");
    await expect(status).toContainText("draft");
  });

  test("field rows show the case values the approval is covering", async ({ page }) => {
    await page.goto(`/cases/${CASE_ID}/submit`);

    await expect(page.getByTestId("field-row-applicant")).toContainText("Maya Johnson");
    await expect(page.getByTestId("field-row-matter")).toContainText("SNAP redetermination");
    await expect(page.getByTestId("field-row-portal")).toContainText("county-benefits-portal");
    await expect(page.getByTestId("field-row-evidence")).toContainText("Verify identity");
  });

  test("each approval is recorded individually and advances the progress counter", async ({
    page,
  }) => {
    await page.goto(`/cases/${CASE_ID}/submit`);

    await page.getByTestId("approve-applicant").check();
    await expect(page.getByTestId("approve-applicant")).toBeChecked();
    await expect(page.getByTestId("approval-progress")).toContainText("1/4 fields approved");
    await expect(page.getByTestId("approve-matter")).not.toBeChecked();

    await page.getByTestId("approve-matter").check();
    await expect(page.getByTestId("approval-progress")).toContainText("2/4 fields approved");

    await page.getByTestId("approve-matter").uncheck();
    await expect(page.getByTestId("approve-matter")).not.toBeChecked();
    await expect(page.getByTestId("approval-progress")).toContainText("1/4 fields approved");

    // Still a draft even with a partial approval set.
    await expect(page.getByTestId("submission-status")).toHaveAttribute("data-status", "draft");
  });

  test("applying every field approval still never leaves draft", async ({ page }) => {
    await page.goto(`/cases/${CASE_ID}/submit`);

    for (const key of FIELD_KEYS) {
      await page.getByTestId(`approve-${key}`).check();
      await expect(page.getByTestId(`approve-${key}`)).toBeChecked();
    }

    await expect(page.getByTestId("approval-progress")).toContainText("4/4 fields approved");

    const status = page.getByTestId("submission-status");
    await expect(status).toHaveAttribute("data-status", "draft");
    await expect(status).not.toContainText("running");
    await expect(status).not.toContainText("confirmed");
    await expect(page.getByText(/submitted|confirmed|running/i)).toHaveCount(0);
  });

  test("the gate is per case: an immigration case targets the agency e-filing portal", async ({
    page,
  }) => {
    await page.goto("/cases/case-1045/submit");

    await expect(page.getByTestId("submit-review")).toHaveAttribute("data-case-id", "case-1045");
    await expect(page.getByTestId("field-row-applicant")).toContainText("Ama Osei");
    await expect(page.getByTestId("field-row-portal")).toContainText("agency-efiling-portal");
    await expect(page.getByTestId("approval-progress")).toContainText("0/4 fields approved");
    await expect(page.getByTestId("submission-status")).toHaveAttribute("data-status", "draft");
  });

  test("an unknown case id closes the gate instead of rendering approvals", async ({ page }) => {
    await page.goto("/cases/case-does-not-exist/submit");

    await expect(page.getByTestId("submit-unknown-case")).toBeVisible();
    await expect(page.getByTestId("submit-review")).toHaveCount(0);
    await expect(page.getByTestId("field-approvals")).toHaveCount(0);
  });
});
