import { test, expect } from "@playwright/test";

/**
 * Feature: Spec Drift Registry — versioned form/fee/photo requirements with
 * automatic open-case recheck.
 *
 * Surface under test: /specs (registry summary, tracked authority documents,
 * detected-change diff viewer, and the per-case advisory recheck panel).
 * Rechecking is read-only/advisory — nothing is ever submitted from this page.
 */

test.describe("spec drift registry", () => {
  test("registry page renders with authority stats and tracked documents", async ({ page }) => {
    await page.goto("/specs");

    await expect(page.getByTestId("specs-page")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Spec Drift Registry" })).toBeVisible();

    await expect(page.getByTestId("spec-stat-documents")).toBeVisible();
    await expect(page.getByTestId("spec-stat-assertions")).toBeVisible();
    await expect(page.getByTestId("spec-stat-changes")).toBeVisible();
    await expect(page.getByTestId("spec-stat-high-severity")).toBeVisible();

    await expect(page.getByTestId(/^spec-document-/).first()).toBeVisible();
  });

  test("registry summary counters are numeric", async ({ page }) => {
    await page.goto("/specs");

    for (const id of [
      "spec-stat-documents",
      "spec-stat-assertions",
      "spec-stat-changes",
      "spec-stat-high-severity",
    ]) {
      const card = page.getByTestId(id);
      await expect(card).toBeVisible();
      await expect(card).toContainText(/\d+/);
    }
  });

  test("diff viewer lists detected spec changes", async ({ page }) => {
    await page.goto("/specs");

    const diffViewer = page.getByTestId("spec-diff-viewer");
    await expect(diffViewer).toBeVisible();
    await expect(diffViewer).toContainText("Detected spec changes");
  });

  test("back link returns to the open cases list", async ({ page }) => {
    await page.goto("/specs");
    await page.getByTestId("specs-back-to-cases").click();
    await expect(page.getByTestId("cases-page")).toBeVisible();
  });

  test("per-case recheck panel shows case context and status counts", async ({ page }) => {
    await page.goto("/specs");

    await expect(page.getByTestId("spec-drift-review")).toBeVisible();

    const caseLine = page.getByTestId("spec-recheck-case");
    await expect(caseLine).toBeVisible();
    await expect(caseLine).toContainText(/case-/);

    await expect(page.getByTestId("spec-drift-summary")).toBeVisible();
    await expect(page.getByTestId("spec-count-drift")).toContainText(/\d+\s*drift/i);
    await expect(page.getByTestId("spec-count-unknown")).toContainText(/\d+\s*unknown/i);
    await expect(page.getByTestId("spec-count-ok")).toContainText(/\d+\s*ok/i);

    await expect(page.getByTestId("spec-check-list")).toBeVisible();
    await expect(page.getByTestId("spec-check-list").locator("li").first()).toBeVisible();
  });

  test("status filters narrow the recheck list and reflect pressed state", async ({ page }) => {
    await page.goto("/specs");

    const filterAll = page.getByTestId("spec-filter-all");
    await expect(filterAll).toHaveAttribute("aria-pressed", "true");

    for (const status of ["drift", "unknown", "ok"] as const) {
      const filter = page.getByTestId(`spec-filter-${status}`);
      await expect(filter).toBeVisible();
      await filter.click();
      await expect(filter).toHaveAttribute("aria-pressed", "true");
      await expect(filterAll).toHaveAttribute("aria-pressed", "false");
      await expect(page.getByTestId("spec-check-list")).toBeVisible();
      await expect(page.getByTestId("spec-check-list").locator("li").first()).toBeVisible();
    }

    await filterAll.click();
    await expect(filterAll).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("spec-filter-drift")).toHaveAttribute("aria-pressed", "false");
  });

  test("recheck stays advisory — no submit or file action is offered", async ({ page }) => {
    await page.goto("/specs");

    const review = page.getByTestId("spec-drift-review");
    await expect(review).toBeVisible();
    await expect(review.getByRole("button", { name: /submit|file|send/i })).toHaveCount(0);
  });
});
