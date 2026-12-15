import { test, expect } from "@playwright/test";

const PACKET_URL = "/packets/pkt-1001";

test.describe("Form Spec Compiler — packet validation", () => {
  test("packet detail loads with form spec version and fields", async ({ page }) => {
    await page.goto(PACKET_URL);
    await expect(page.getByTestId("packet-detail")).toBeVisible();
    const versionText = await page.getByTestId("packet-spec-version").innerText();
    expect(versionText).toContain("@");
    const fields = page.locator('[data-testid^="packet-field-"]');
    expect(await fields.count()).toBeGreaterThan(0);
  });

  test("validation produces findings with severity and message", async ({ page }) => {
    await page.goto(PACKET_URL);
    await expect(page.getByTestId("packet-detail")).toBeVisible();
    await expect(page.getByTestId("validation-findings")).not.toBeVisible();
    await page.getByTestId("validate-packet-button").click();
    await expect(page.getByTestId("validation-findings")).toBeVisible({ timeout: 10000 });
    const findings = page.locator('[data-testid^="validation-finding-"]');
    expect(await findings.count()).toBeGreaterThan(0);
    const first = findings.first();
    await expect(first.getByTestId("finding-severity")).toHaveText(/Error|Warning/);
    await expect(first.getByTestId("finding-message")).not.toBeEmpty();
  });

  test("validation is deterministic across reloads", async ({ page }) => {
    await page.goto(PACKET_URL);
    await page.getByTestId("validate-packet-button").click();
    await expect(page.getByTestId("validation-findings")).toBeVisible({ timeout: 10000 });
    const before = await page.getByTestId("validation-findings").innerText();

    await page.reload();
    await page.getByTestId("validate-packet-button").click();
    await expect(page.getByTestId("validation-findings")).toBeVisible({ timeout: 10000 });
    const after = await page.getByTestId("validation-findings").innerText();

    expect(after).toBe(before);
  });
});
