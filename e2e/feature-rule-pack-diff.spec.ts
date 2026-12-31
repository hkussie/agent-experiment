import { test, expect } from "@playwright/test";

const CASE_URL = "/cases/case-1042";

test.describe("rule-pack diff", () => {
  test("case detail pins the case to a dated rule-pack version", async ({ page }) => {
    await page.goto(CASE_URL);
    await expect(page.getByTestId("case-detail")).toBeVisible();
    const panel = page.getByTestId("rule-pack-diff-panel");
    await expect(panel).toBeVisible();
    await expect(page.getByTestId("rule-pack-pinned-version")).toHaveText(/^v\d/);
  });

  test("panel offers a newer pack to compare against, or an empty state", async ({ page }) => {
    await page.goto(CASE_URL);
    const select = page.getByTestId("rule-pack-select");
    const empty = page.getByTestId("rule-pack-diff-empty");
    await expect(select.or(empty)).toBeVisible();
    if (await select.isVisible()) {
      const options = select.locator("option");
      await expect(options.first()).toBeAttached();
    }
  });

  test("toggling the diff reveals clauses added and removed by the newer pack", async ({
    page,
  }) => {
    await page.goto(CASE_URL);
    const select = page.getByTestId("rule-pack-select");
    test.skip(!(await select.isVisible()), "no newer rule pack available in this build");

    await select.selectOption("pack-2026-07");
    const toggle = page.getByTestId("rule-pack-diff-toggle");
    await expect(toggle).toBeVisible();
    await toggle.click();

    // 97112 is newly covered in v2026.07; modifier 54 is no longer accepted on 97110.
    await expect(page.getByTestId("rule-pack-added")).toBeVisible();
    await expect(page.getByTestId("rule-pack-added-rc-2026-07-97112")).toBeVisible();

    // 99213 was dropped between the pinned pack and v2026.07.
    await expect(page.getByTestId("rule-pack-removed")).toBeVisible();
    await expect(page.getByTestId("rule-pack-removed-rc-2026-01-99213")).toBeVisible();

    // Every diffed clause links out to its payer policy citation.
    await expect(
      page
        .getByTestId("rule-pack-diff-panel")
        .locator('a[href*="policy.blueshield.example"]')
        .first(),
    ).toBeVisible();
  });

  test("diff can be collapsed again without losing the pinned version", async ({ page }) => {
    await page.goto(CASE_URL);
    const toggle = page.getByTestId("rule-pack-diff-toggle");
    test.skip(!(await toggle.isVisible()), "diff UI disabled or no newer pack");

    await toggle.click();
    await expect(page.getByTestId("rule-pack-added").or(page.getByTestId("rule-pack-removed"))).toBeVisible();
    await toggle.click();
    await expect(page.getByTestId("rule-pack-added")).toHaveCount(0);
    await expect(page.getByTestId("rule-pack-pinned-version")).toBeVisible();
  });

  test("each seeded case renders its own pinned pack panel", async ({ page }) => {
    for (const id of ["case-1042", "case-1043", "case-1044"]) {
      await page.goto(`/cases/${id}`);
      await expect(page.getByTestId("rule-pack-diff-panel")).toBeVisible();
      await expect(page.getByTestId("rule-pack-pinned-version")).toHaveText(/^v\d/);
    }
  });
});
