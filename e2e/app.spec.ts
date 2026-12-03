import { test, expect } from "@playwright/test";

test("dashboard loads with brand and stats", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("brand")).toHaveText("CasePilot");
  await expect(page.getByTestId("dashboard")).toBeVisible();
  await expect(page.getByTestId("stat-active-cases")).toBeVisible();
  await expect(page.getByTestId("stat-outstanding")).toBeVisible();
});

test("navigation reaches cases and templates", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("nav-cases").click();
  await expect(page.getByTestId("cases-page")).toBeVisible();
  await page.getByTestId("nav-templates").click();
  await expect(page.getByTestId("templates-page")).toBeVisible();
});

test("case grid lists seeded cases and opens a detail page", async ({ page }) => {
  await page.goto("/cases");
  await expect(page.getByTestId("case-card-case-1042")).toBeVisible();
  await page.getByTestId("case-card-case-1042").click();
  await expect(page.getByTestId("case-detail")).toBeVisible();
  await expect(page.getByTestId("case-checklist")).toBeVisible();
  await expect(page.getByTestId("copilot-panel")).toBeVisible();
});

test("copilot generates a draft with confidence tag", async ({ page }) => {
  await page.goto("/cases/case-1042");
  await page.getByTestId("generate-draft-button").click();
  await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId("draft-headline")).toContainText("draft");
  await expect(page.getByTestId("draft-body")).toContainText("Maya Johnson");
  await expect(page.getByTestId("draft-confidence")).toBeVisible();
});

test("template library renders all seeded templates", async ({ page }) => {
  await page.goto("/templates");
  await expect(page.getByTestId("template-card-tpl-benefits-redetermination")).toBeVisible();
  await expect(page.getByTestId("template-card-tpl-insurance-appeal")).toBeVisible();
  await expect(page.getByTestId("template-card-tpl-billing-resubmission")).toBeVisible();
  await expect(page.getByTestId("template-card-tpl-immigration-evidence")).toBeVisible();
});

test("unknown case id returns not found", async ({ page }) => {
  const response = await page.goto("/cases/case-does-not-exist");
  expect(response?.status()).toBe(404);
});
