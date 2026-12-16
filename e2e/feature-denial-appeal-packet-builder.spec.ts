import { test, expect } from "@playwright/test";

/**
 * Denial Appeal Packet Builder with Citation Ledger
 * Route under test: /cases/[id]/appeal (seeded case-1043 carries a denial: den-8801 / BlueShield EX-7.2)
 */
test.describe("denial appeal packet builder", () => {
  test("appeal page renders case context and the manual-send notice", async ({ page }) => {
    await page.goto("/cases/case-1043/appeal");

    await expect(page.getByTestId("appeal-page")).toBeVisible();
    await expect(page.getByTestId("appeal-case-title")).toContainText("Prior auth appeal");
    await expect(page.getByTestId("appeal-case-applicant")).toHaveText("Diego Ramirez");
    await expect(page.getByTestId("appeal-case-category")).toHaveText("insurance");
    await expect(page.getByTestId("appeal-case-status")).toHaveText("Gathering Docs");
    await expect(page.getByTestId("appeal-case-outstanding")).toHaveText("3");

    // Human-in-the-loop invariant: nothing is auto-submitted.
    await expect(page.getByTestId("appeal-manual-send-notice")).toContainText(
      "nothing leaves CasePilot automatically",
    );
  });

  test("builder surfaces the denial, policy selector, and citation controls", async ({ page }) => {
    await page.goto("/cases/case-1043/appeal");

    await expect(page.getByTestId("appeal-builder")).toBeVisible();
    await expect(page.getByTestId("denial-summary")).toContainText("BlueShield");
    await expect(page.getByTestId("denial-summary")).toContainText("EX-7.2");
    await expect(page.getByTestId("manual-send-note")).toContainText("Manual send only");

    const policySelect = page.getByTestId("policy-select");
    await expect(policySelect).toBeVisible();
    expect(await policySelect.locator("option").count()).toBeGreaterThan(0);

    const pageInput = page.getByTestId("citation-page-input");
    await expect(pageInput).toBeVisible();
    await pageInput.fill("4");
    await expect(pageInput).toHaveValue("4");

    await expect(page.getByTestId("generate-packet-button")).toBeEnabled();
  });

  test("switching the cited policy version keeps exactly one version selected", async ({ page }) => {
    await page.goto("/cases/case-1043/appeal");

    const policySelect = page.getByTestId("policy-select");
    const options = policySelect.locator("option");
    await expect(options.first()).toBeAttached();

    const count = await options.count();
    if (count > 1) {
      const secondValue = await options.nth(1).getAttribute("value");
      expect(secondValue).toBeTruthy();
      await policySelect.selectOption(secondValue as string);
      await expect(policySelect).toHaveValue(secondValue as string);
    }
  });

  test("assembling a packet renders the packet output", async ({ page }) => {
    await page.goto("/cases/case-1043/appeal");

    await page.getByTestId("citation-page-input").fill("2");
    await page.getByTestId("generate-packet-button").click();

    await expect(page.getByTestId("packet-output")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("appeal-error")).toHaveCount(0);
  });

  test("packet assembly still shows the manual-send guardrail afterwards", async ({ page }) => {
    await page.goto("/cases/case-1043/appeal");

    await page.getByTestId("generate-packet-button").click();
    await expect(page.getByTestId("packet-output")).toBeVisible({ timeout: 15000 });

    await expect(page.getByTestId("manual-send-note")).toContainText(
      "nothing is auto-submitted",
    );
    await expect(page.getByTestId("appeal-manual-send-notice")).toBeVisible();
  });

  test("back link returns to the case detail page", async ({ page }) => {
    await page.goto("/cases/case-1043/appeal");

    await page.getByTestId("appeal-back-to-case").click();

    await expect(page).toHaveURL(/\/cases\/case-1043$/);
    await expect(page.getByTestId("case-detail")).toBeVisible();
  });

  test("unknown case id has no appeal page", async ({ page }) => {
    const response = await page.goto("/cases/case-does-not-exist/appeal");
    expect(response?.status()).toBe(404);
  });
});
