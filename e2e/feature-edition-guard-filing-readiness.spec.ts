import { test, expect } from "@playwright/test";

// Edition Guard — form-edition and fee drift checker.
// Covers the readiness surface on /cases/[id]: seeded case data flows from lib/data.ts
// into the server page and arrives at the panel as a prop, so these tests exercise the
// real seeded immigration case (case-1045, I-485 + I-765 detected editions) and a case
// with no detected documents (case-1042).

const IMMIGRATION_CASE = "case-1045"; // Ama Osei — detected I-485/I-765 editions
const BENEFITS_CASE = "case-1042"; // Maya Johnson — no detected documents

test.describe("Edition Guard — filing readiness", () => {
  test("panel renders on a case detail page with the case date as the default as-of", async ({
    page,
  }) => {
    await page.goto(`/cases/${IMMIGRATION_CASE}`);

    await expect(page.getByTestId("case-detail")).toBeVisible();

    const panel = page.getByTestId("filing-readiness-panel");
    await expect(panel).toBeVisible();

    await expect(page.getByTestId("readiness-as-of-input")).toBeVisible();
    await expect(page.getByTestId("readiness-as-of-input")).toHaveValue("2026-12-01");

    const runButton = page.getByTestId("readiness-run-button");
    await expect(runButton).toBeVisible();
    await expect(runButton).toHaveText(/Run readiness check/i);

    // Nothing has been evaluated yet — findings only appear after an explicit run.
    await expect(page.getByTestId("readiness-results")).toHaveCount(0);
  });

  test("running the check renders findings plus an as-of spec snapshot", async ({ page }) => {
    await page.goto(`/cases/${IMMIGRATION_CASE}`);

    await page.getByTestId("readiness-run-button").click();

    await expect(page.getByTestId("readiness-results")).toBeVisible();
    await expect(page.getByTestId("readiness-snapshot-date")).toBeVisible();
    await expect(page.getByTestId("readiness-snapshot-date")).toContainText("as of");
    await expect(page.getByTestId("readiness-blocker-count")).toBeVisible();
    await expect(page.getByTestId("readiness-blocker-count")).toContainText("Blockers");
  });

  test("re-running against an earlier filing date is reproducible and updates the snapshot", async ({
    page,
  }) => {
    await page.goto(`/cases/${IMMIGRATION_CASE}`);

    const asOfInput = page.getByTestId("readiness-as-of-input");
    await asOfInput.fill("2024-03-01");
    await expect(asOfInput).toHaveValue("2024-03-01");

    await page.getByTestId("readiness-run-button").click();
    await expect(page.getByTestId("readiness-results")).toBeVisible();
    await expect(page.getByTestId("readiness-snapshot-date")).toContainText("as of");

    // Re-running with the original date keeps the surface working (no one-shot state).
    await asOfInput.fill("2026-12-01");
    await page.getByTestId("readiness-run-button").click();
    await expect(page.getByTestId("readiness-results")).toBeVisible();
    await expect(page.getByTestId("readiness-snapshot-date")).toContainText("as of");
  });

  test("a case with no detected documents still produces an advisory run", async ({ page }) => {
    await page.goto(`/cases/${BENEFITS_CASE}`);

    await expect(page.getByTestId("filing-readiness-panel")).toBeVisible();
    await expect(page.getByTestId("readiness-as-of-input")).toHaveValue("2026-11-24");

    await page.getByTestId("readiness-run-button").click();

    await expect(page.getByTestId("readiness-results")).toBeVisible();
    await expect(page.getByTestId("readiness-snapshot-date")).toContainText("as of");
    await expect(page.getByTestId("readiness-blocker-count")).toBeVisible();
  });

  test("findings stay advisory — no submit, file, or export action is offered", async ({
    page,
  }) => {
    await page.goto(`/cases/${IMMIGRATION_CASE}`);

    await page.getByTestId("readiness-run-button").click();
    const results = page.getByTestId("readiness-results");
    await expect(results).toBeVisible();

    // Human-in-the-loop: the readiness surface never submits or exports a filing.
    await expect(results.getByRole("button", { name: /submit|file now|export/i })).toHaveCount(0);
    await expect(
      page.getByTestId("filing-readiness-panel").getByTestId("readiness-run-button"),
    ).toBeEnabled();
  });
});
