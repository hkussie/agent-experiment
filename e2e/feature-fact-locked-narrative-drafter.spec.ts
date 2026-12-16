import { test, expect } from "@playwright/test";

const LEDGER = "/cases/case-1042/ledger";

test.describe("fact-locked narrative drafter — evidence ledger", () => {
  test("ledger page renders case context and grounding policy", async ({ page }) => {
    await page.goto(LEDGER);

    await expect(page.getByTestId("ledger-page")).toBeVisible();
    await expect(page.getByTestId("ledger-mode-badge")).toHaveText(/human review required/i);
    await expect(page.getByTestId("ledger-case-title")).toContainText("SNAP redetermination");
    await expect(page.getByTestId("ledger-applicant")).toHaveText("Maya Johnson");
    await expect(page.getByTestId("ledger-case-summary")).toBeVisible();
    await expect(page.getByTestId("ledger-outstanding-count")).toBeVisible();
    await expect(page.getByTestId("ledger-policy")).toContainText("cite");

    const segmentCount = Number((await page.getByTestId("ledger-segment-count").textContent())?.trim());
    expect(segmentCount).toBeGreaterThan(0);
  });

  test("drafter exposes segments and review progress", async ({ page }) => {
    await page.goto(LEDGER);

    const drafter = page.getByTestId("fact-locked-drafter");
    await expect(drafter).toBeVisible();
    await expect(page.getByTestId("ledger-progress")).toContainText(/sentences reviewed/i);

    const rows = drafter.locator("li");
    await expect(rows.first()).toBeVisible();

    const total = await rows.count();
    expect(total).toBeGreaterThan(0);

    const segmentCount = Number((await page.getByTestId("ledger-segment-count").textContent())?.trim());
    expect(total).toBe(segmentCount);
  });

  test("claim-type filters narrow and restore the segment list", async ({ page }) => {
    await page.goto(LEDGER);

    await expect(page.getByTestId("ledger-filters")).toBeVisible();
    for (const id of ["all", "fact", "inference", "advocacy"]) {
      await expect(page.getByTestId(`ledger-filter-${id}`)).toBeVisible();
    }

    const rows = page.getByTestId("fact-locked-drafter").locator("li");
    const allCount = await rows.count();
    expect(allCount).toBeGreaterThan(0);

    await page.getByTestId("ledger-filter-fact").click();
    const factCount = await rows.count();
    expect(factCount).toBeLessThanOrEqual(allCount);

    await page.getByTestId("ledger-filter-advocacy").click();
    const advocacyCount = await rows.count();
    expect(advocacyCount).toBeLessThanOrEqual(allCount);

    await page.getByTestId("ledger-filter-all").click();
    await expect(rows).toHaveCount(allCount);
  });

  test("back link returns to the case detail page", async ({ page }) => {
    await page.goto(LEDGER);

    await page.getByTestId("ledger-back-link").click();

    await expect(page).toHaveURL(/\/cases\/case-1042$/);
    await expect(page.getByTestId("case-detail")).toBeVisible();
    await expect(page.getByTestId("case-checklist")).toBeVisible();
  });

  test("ledger is built for other seeded cases too", async ({ page }) => {
    await page.goto("/cases/case-1045/ledger");

    await expect(page.getByTestId("ledger-page")).toBeVisible();
    await expect(page.getByTestId("ledger-case-title")).toContainText("I-485");
    await expect(page.getByTestId("ledger-applicant")).toHaveText("Ama Osei");
    await expect(page.getByTestId("fact-locked-drafter")).toBeVisible();

    const segmentCount = Number((await page.getByTestId("ledger-segment-count").textContent())?.trim());
    expect(segmentCount).toBeGreaterThan(0);
  });

  test("unknown case id returns not found on the ledger route", async ({ page }) => {
    const response = await page.goto("/cases/case-does-not-exist/ledger");
    expect(response?.status()).toBe(404);
    await expect(page.getByTestId("ledger-page")).toHaveCount(0);
  });
});
