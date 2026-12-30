import { test, expect } from "@playwright/test";

const BENEFITS_CASE = "/cases/case-1042";
const SEEDED_CASE_IDS = ["case-1042", "case-1043", "case-1044", "case-1045"];

test.describe("Readiness gate — deterministic pre-submission checks", () => {
  test("renders verdict counts and the applicable requirements on a case", async ({ page }) => {
    await page.goto(BENEFITS_CASE);
    await expect(page.getByTestId("case-detail")).toBeVisible();

    const gate = page.getByTestId("readiness-gate");
    await expect(gate).toBeVisible();

    // One satisfied requirement (pay stubs collected) => exactly one PASS.
    await expect(page.getByTestId("readiness-count-pass")).toContainText("1");
    await expect(page.getByTestId("readiness-count-fail")).toBeVisible();
    await expect(page.getByTestId("readiness-count-unknown")).toBeVisible();

    // Both benefits requirements for this case are listed by name.
    await expect(gate).toContainText("Income verification");
    await expect(gate).toContainText("Residency attestation");
  });

  test("blocks submission while a requirement is unresolved", async ({ page }) => {
    await page.goto(BENEFITS_CASE);

    await expect(page.getByTestId("readiness-gate")).toBeVisible();

    // The landlord residency affidavit is still outstanding on case-1042.
    await expect(page.getByTestId("readiness-submit-state")).toContainText("blocked");

    const submit = page.getByTestId("readiness-submit-button");
    await expect(submit).toBeVisible();
    await expect(submit).toBeDisabled();
    await expect(submit).toContainText("human review required");
  });

  test("status filters narrow the list and expose their pressed state", async ({ page }) => {
    await page.goto(BENEFITS_CASE);

    const gate = page.getByTestId("readiness-gate");
    await expect(gate).toBeVisible();

    const allFilter = page.getByTestId("readiness-filter-all");
    await expect(allFilter).toHaveAttribute("aria-pressed", "true");

    const blockingFilter = page.getByTestId("readiness-filter-fail");
    await expect(blockingFilter).toHaveAttribute("aria-pressed", "false");
    await blockingFilter.click();
    await expect(blockingFilter).toHaveAttribute("aria-pressed", "true");
    await expect(gate).toContainText("Residency attestation");
    await expect(gate).not.toContainText("Income verification");

    await page.getByTestId("readiness-filter-unknown").click();
    await expect(page.getByTestId("readiness-filter-unknown")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(gate).toBeVisible();
    await expect(page.getByTestId("readiness-submit-state")).toContainText("blocked");

    await page.getByTestId("readiness-filter-pass").click();
    await expect(page.getByTestId("readiness-filter-pass")).toHaveAttribute("aria-pressed", "true");
    await expect(gate).toContainText("Income verification");

    await allFilter.click();
    await expect(allFilter).toHaveAttribute("aria-pressed", "true");
    await expect(gate).toContainText("Income verification");
    await expect(gate).toContainText("Residency attestation");
  });

  test("gate is mounted for every seeded case", async ({ page }) => {
    for (const id of SEEDED_CASE_IDS) {
      await page.goto(`/cases/${id}`);
      await expect(page.getByTestId("case-detail")).toBeVisible();
      await expect(page.getByTestId("readiness-gate")).toBeVisible();
      await expect(page.getByTestId("readiness-submit-state")).toBeVisible();
      await expect(page.getByTestId("readiness-submit-button")).toBeVisible();
    }
  });

  test("copilot drafting never overrides readiness verdicts", async ({ page }) => {
    await page.goto(BENEFITS_CASE);

    const passCount = page.getByTestId("readiness-count-pass");
    await expect(passCount).toContainText("1");
    await expect(page.getByTestId("readiness-submit-state")).toContainText("blocked");

    await page.getByTestId("generate-draft-button").click();
    await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 15000 });

    // Deterministic evaluator still owns the verdicts after a draft is generated.
    await expect(passCount).toContainText("1");
    await expect(page.getByTestId("readiness-submit-state")).toContainText("blocked");
    await expect(page.getByTestId("readiness-submit-button")).toBeDisabled();
  });
});
