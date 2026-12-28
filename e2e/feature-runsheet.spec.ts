import { test, expect } from "@playwright/test";

const RUN_SHEET_PATH = "/cases/case-1045/runsheet";

test.describe("Run sheet — edition-aware, human-executed field plan", () => {
  test("renders pinned form, edition and generation metadata", async ({ page }) => {
    await page.goto(RUN_SHEET_PATH);

    await expect(page.getByTestId("runsheet-page")).toBeVisible();
    await expect(page.getByTestId("runsheet-subtitle")).toContainText("Ama Osei");
    await expect(page.getByTestId("runsheet-subtitle")).toContainText("Nothing here is filed automatically");

    await expect(page.getByTestId("runsheet-form-number")).toContainText("I-485 Supplement A");
    await expect(page.getByTestId("runsheet-form-number")).toContainText("USCIS");
    await expect(page.getByTestId("runsheet-edition-date")).toHaveText("2024-04-01");
    await expect(page.getByTestId("runsheet-generated-at")).toContainText("2026-11-30");
    await expect(page.getByTestId("runsheet-status")).toHaveText("in_progress");

    await expect(page.getByTestId("runsheet-panel")).toBeVisible();
    await expect(page.getByTestId("runsheet-title")).toContainText("I-485 Supplement A");
    await expect(page.getByTestId("runsheet-edition")).toContainText("Edition");

    await expect(page.getByTestId("runsheet-disclaimer")).toBeVisible();
  });

  test("superseded edition surfaces a banner and edition warning", async ({ page }) => {
    await page.goto(RUN_SHEET_PATH);

    const banner = page.getByTestId("runsheet-superseded-banner").first();
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Superseded edition");

    const warning = page.getByTestId("runsheet-edition-warning").first();
    await expect(warning).toBeVisible();
    await expect(warning).toContainText("2024-04-01");
    await expect(warning).toContainText("2026-09-01");
  });

  test("step checkoff updates progress and reset clears it", async ({ page }) => {
    await page.goto(RUN_SHEET_PATH);

    await expect(page.getByTestId("runsheet-panel")).toBeVisible();
    const steps = page.getByTestId("runsheet-steps");
    await expect(steps).toBeVisible();

    const boxes = steps.getByRole("checkbox");
    const total = await boxes.count();
    expect(total).toBeGreaterThan(0);

    await expect(page.getByTestId("runsheet-progress")).toContainText(`of ${total} steps checked`);
    await expect(page.getByTestId("runsheet-remaining")).toContainText("required step(s) open");

    await page.getByTestId("runsheet-reset").click();
    await expect(page.getByTestId("runsheet-progress")).toHaveText(`0 of ${total} steps checked`);

    await boxes.first().check();
    await expect(boxes.first()).toBeChecked();
    await expect(page.getByTestId("runsheet-progress")).toHaveText(`1 of ${total} steps checked`);

    await page.getByTestId("runsheet-reset").click();
    await expect(page.getByTestId("runsheet-progress")).toHaveText(`0 of ${total} steps checked`);
    await expect(boxes.first()).not.toBeChecked();
  });

  test("case without a generated run sheet shows the empty state", async ({ page }) => {
    await page.goto("/cases/case-1044/runsheet");

    await expect(page.getByTestId("runsheet-page")).toBeVisible();
    await expect(page.getByTestId("runsheet-empty")).toBeVisible();
    await expect(page.getByTestId("runsheet-empty")).toContainText("No run sheet has been generated");
    await expect(page.getByTestId("runsheet-status")).toHaveText("not_started");
    await expect(page.getByTestId("runsheet-panel")).toHaveCount(0);
    await expect(page.getByTestId("runsheet-superseded-banner")).toHaveCount(0);
  });

  test("back link returns to the case detail page", async ({ page }) => {
    await page.goto(RUN_SHEET_PATH);

    await page.getByTestId("runsheet-back-link").click();
    await expect(page).toHaveURL(/\/cases\/case-1045$/);
    await expect(page.getByTestId("case-detail")).toBeVisible();
  });

  test("unknown case id returns 404 for the run sheet route", async ({ page }) => {
    const response = await page.goto("/cases/case-does-not-exist/runsheet");
    expect(response?.status()).toBe(404);
  });
});
