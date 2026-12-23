import { test, expect } from "@playwright/test";

/**
 * Template win-rate telemetry.
 *
 * Covers the outcome ledger (human-entered, post-hoc), the org-scoped session
 * badge, the append-only write path, and the server-side win-rate aggregation
 * rendered on /outcomes.
 */
test.describe("template win-rate telemetry", () => {
  test("outcomes ledger renders scoped to the session org", async ({ page }) => {
    await page.goto("/outcomes");

    await expect(page.getByTestId("outcomes-page")).toBeVisible();
    await expect(page.getByTestId("session-org")).toBeVisible();
    await expect(page.getByTestId("session-org")).toContainText(
      "Northstar Appeals Group",
    );

    // Multi-tenant shape is exercised even with the fake session: no other
    // org's data may leak into the page.
    await expect(page.getByTestId("outcomes-page")).not.toContainText(
      "Riverbend Revenue Cycle",
    );
  });

  test("navigation reaches the outcomes ledger", async ({ page }) => {
    await page.goto("/");
    await page.getByTestId("nav-outcomes").click();
    await expect(page.getByTestId("outcomes-page")).toBeVisible();
    await expect(page.getByTestId("outcome-form")).toBeVisible();
  });

  test("win-rate table summarises every seeded template version", async ({
    page,
  }) => {
    await page.goto("/outcomes");

    await expect(page.getByTestId("win-rate-table")).toBeVisible();

    const rows = page.getByTestId(/^win-rate-row-/);
    await expect(rows).toHaveCount(4);

    const firstRow = rows.first();
    await expect(firstRow).toBeVisible();
    await expect(firstRow.getByTestId(/^win-rate-approval-/)).toBeVisible();
    await expect(firstRow.getByTestId(/^win-rate-count-/)).toBeVisible();
  });

  test("incomplete outcome is rejected with a validation error", async ({
    page,
  }) => {
    await page.goto("/outcomes");

    await page.getByTestId("outcome-submit").click();

    await expect(page.getByTestId("outcome-form-error")).toBeVisible();
    await expect(page.getByTestId("outcome-form-error")).toContainText(
      /required|select/i,
    );
  });

  test("logging an outcome appends to the ledger and feeds the win rate", async ({
    page,
  }) => {
    await page.goto("/outcomes");

    const count = page.getByTestId("outcome-count");
    await expect(count).toBeVisible();
    const before = (await count.innerText()).trim();

    await page.getByTestId("outcome-case").selectOption("case-1043");
    await page
      .getByTestId("outcome-template-version")
      .selectOption({ index: 1 });
    await page.getByTestId("outcome-denial-code").fill("EXCL-7.2");
    await page.getByTestId("outcome-decision").selectOption("approved");
    await page.getByTestId("outcome-submit").click();

    await expect(page.getByTestId("outcome-form-error")).toHaveCount(0);
    await expect(count).not.toHaveText(before);

    const ledger = page.getByTestId("outcome-ledger");
    await expect(ledger).toBeVisible();
    await expect(ledger).toContainText("EXCL-7.2");
    await expect(ledger).toContainText(/approved/i);

    // The new row is attributed to a reviewer, not an anonymous write.
    await expect(ledger).toContainText("Nadia Whitfield");

    // Aggregation reflects the freshly logged outcome.
    const row = page.getByTestId(/^win-rate-row-/).first();
    await expect(row).toBeVisible();
    await expect(row.getByTestId(/^win-rate-count-/)).not.toHaveText("0");
  });

  test("audit trail records the reviewer and timestamp per outcome", async ({
    page,
  }) => {
    await page.goto("/outcomes");

    const firstOutcome = page.getByTestId(/^outcome-row-/).first();
    await expect(firstOutcome).toBeVisible();
    await expect(firstOutcome.getByTestId(/^outcome-reviewer-/)).toBeVisible();
    await expect(firstOutcome.getByTestId(/^outcome-logged-at-/)).toBeVisible();
    await expect(firstOutcome.getByTestId(/^outcome-decision-/)).toBeVisible();
    await expect(firstOutcome.getByTestId(/^outcome-denial-code-/)).toBeVisible();
  });
});
