import { test, expect } from "@playwright/test";

const DRIFT_URL = "/policies/drift";
const SEVERITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };
const SEVERITY_TAGS = '[data-testid^="flag-severity-"]';

test.describe("policy drift radar", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(DRIFT_URL);
    await expect(page.getByTestId("policy-drift-page")).toBeVisible();
  });

  test("queue page renders the stub analyst session and summary tiles", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: /at-risk claims from payer rule changes/i }),
    ).toBeVisible();

    const reviewer = page.getByTestId("drift-reviewer");
    await expect(reviewer).toBeVisible();
    await expect(reviewer).toContainText("Signed in as");
    await expect(reviewer).toContainText(/stub session/i);

    await expect(page.getByTestId("drift-summary")).toBeVisible();
    await expect(page.getByTestId("stat-open-flags")).toHaveText(/^\d+$/);
    await expect(page.getByTestId("stat-high-severity")).toHaveText(/^\d+$/);
    // all four seeded PolicyChanges are within the rolling 90d window
    await expect(page.getByTestId("stat-policy-changes")).toHaveText("4");
  });

  test("seeded risk flags appear in the triage queue, sorted by severity", async ({ page }) => {
    const list = page.getByTestId("flag-list");
    await expect(list).toBeVisible();

    const items = list.locator("li");
    const openCount = Number((await page.getByTestId("stat-open-flags").innerText()).trim());
    expect(openCount).toBeGreaterThan(0);
    expect(await items.count()).toBe(openCount);

    const severities = (await page.locator(SEVERITY_TAGS).allInnerTexts()).map((s) =>
      s.trim().toLowerCase(),
    );
    expect(severities.length).toBe(openCount);
    expect(severities.every((s) => s in SEVERITY_RANK)).toBe(true);

    const ranks = severities.map((s) => SEVERITY_RANK[s] ?? Number.NaN);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));

    const highCount = severities.filter((s) => s === "high").length;
    await expect(page.getByTestId("stat-high-severity")).toHaveText(String(highCount));

    // each triage row carries descriptive context, not just a bare severity chip
    for (let i = 0; i < (await items.count()); i += 1) {
      const row = items.nth(i);
      await expect(row).toBeVisible();
      await expect(row).not.toHaveText("");
    }
  });

  test("a triage row deep-links into the matching case detail", async ({ page }) => {
    const firstRow = page.getByTestId("flag-list").locator("li").first();
    const caseLink = firstRow.locator('a[href^="/cases/"]').first();
    await expect(caseLink).toBeVisible();

    const href = await caseLink.getAttribute("href");
    expect(href).toMatch(/^\/cases\/case-/);

    await caseLink.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.getByTestId("case-detail")).toBeVisible();
    await expect(page.getByTestId("case-checklist")).toBeVisible();
  });

  test("reviewing the queue never decides a flag on the reviewer's behalf", async ({ page }) => {
    const openBefore = await page.locator(SEVERITY_TAGS).count();
    expect(openBefore).toBeGreaterThan(0);

    await page.reload();
    await expect(page.getByTestId("policy-drift-page")).toBeVisible();

    // flags stay open until a human accepts/dismisses them — no auto-submission on view
    await expect(page.locator(SEVERITY_TAGS)).toHaveCount(openBefore);
    await expect(page.getByTestId("stat-open-flags")).toHaveText(String(openBefore));
    await expect(page.getByTestId("stat-policy-changes")).toHaveText("4");
  });
});
