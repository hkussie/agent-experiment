import { test, expect } from "@playwright/test";

// Feature: phone intake -> confirmed case file.
// Covers the human confirmation surface only: session provenance (audio ref,
// duration, consent), the per-field extraction grid with confidence + source
// span, the eligibility-critical submission block, and confirm/correct actions.

const INTAKE_URL = "/cases/case-1042/intake";

test.describe("intake confirmation", () => {
  test("renders the intake session with audio provenance and consent", async ({ page }) => {
    await page.goto(INTAKE_URL);

    await expect(page.getByTestId("intake-page")).toBeVisible();
    await expect(page.getByTestId("intake-session-summary")).toBeVisible();
    await expect(page.getByTestId("intake-audio-ref")).toContainText(
      "blob://intake/intake-1042.m4a",
    );
    await expect(page.getByTestId("intake-duration")).toHaveText("6m 52s");
    await expect(page.getByTestId("intake-consent")).toContainText("2026-12-01");
    await expect(page.getByTestId("intake-case-status")).toHaveText("In Review");
  });

  test("extracted fields land as unconfirmed proposals with confidence and spans", async ({
    page,
  }) => {
    await page.goto(INTAKE_URL);
    await expect(page.getByTestId("intake-confirm-grid")).toBeVisible();

    // Every extracted field from the transcript is rendered as a row.
    for (const key of [
      "applicant_name",
      "date_of_birth",
      "country_of_birth",
      "monthly_income",
      "prior_filings",
      "household_size",
    ]) {
      await expect(page.getByTestId(`intake-field-${key}`)).toBeVisible();
    }

    // Values come straight from the extracted field, never from the case record.
    await expect(page.getByTestId("intake-field-applicant_name")).toContainText("Maya Johnson");
    await expect(page.getByTestId("intake-field-country_of_birth")).toContainText("Honduras");
    await expect(page.getByTestId("intake-field-date_of_birth")).toContainText("1989-04-17");

    // Per-field confidence is surfaced so a coordinator can triage low-trust values.
    await expect(page.getByTestId("intake-field-date_of_birth")).toContainText(/72/);
    await expect(page.getByTestId("intake-field-prior_filings")).toContainText(/41/);

    // Audio provenance: the field points back at the span in the recording.
    await expect(page.getByTestId("intake-field-span-date_of_birth")).toBeVisible();

    // The worker only ever inserts unconfirmed/corrected rows; nothing is pre-applied.
    await expect(page.getByTestId("intake-field-status-date_of_birth")).toHaveText(
      /unconfirmed/i,
    );
    await expect(page.getByTestId("intake-field-status-monthly_income")).toHaveText(
      /corrected/i,
    );
  });

  test("submission is blocked while eligibility-critical fields are unconfirmed", async ({
    page,
  }) => {
    await page.goto(INTAKE_URL);

    const page_ = page.getByTestId("intake-page");
    await expect(page_).toContainText(/blocked/i);
    await expect(page_.getByTestId("intake-submission-blocked")).toBeVisible();
    // date_of_birth, country_of_birth and prior_filings are still open at load.
    await expect(page.getByTestId("intake-blocking-banner")).toContainText("3");
  });

  test("coordinator confirms an eligibility-critical field", async ({ page }) => {
    await page.goto(INTAKE_URL);

    await expect(page.getByTestId("intake-field-status-date_of_birth")).toHaveText(
      /unconfirmed/i,
    );

    await page.getByTestId("intake-confirm-date_of_birth").click();

    await expect(page.getByTestId("intake-field-status-date_of_birth")).toHaveText(
      /confirmed/i,
    );
    // The confirmation is attributed to the current reviewer (human-in-the-loop).
    await expect(page.getByTestId("intake-field-confirmer-date_of_birth")).toBeVisible();
    // One fewer critical field outstanding.
    await expect(page.getByTestId("intake-blocking-banner")).toContainText("2");
  });

  test("coordinator corrects a low-confidence field before confirming", async ({ page }) => {
    await page.goto(INTAKE_URL);

    const row = page.getByTestId("intake-field-prior_filings");
    await expect(row).toContainText("SNAP 2024, denied");

    await page.getByTestId("intake-correct-prior_filings").click();
    const input = page.getByTestId("intake-value-prior_filings");
    await expect(input).toBeVisible();
    await input.fill("SNAP 2024, denied (appealed 2025)");
    await page.getByTestId("intake-save-prior_filings").click();

    await expect(page.getByTestId("intake-field-status-prior_filings")).toHaveText(
      /corrected/i,
    );
    await expect(page.getByTestId("intake-field-prior_filings")).toContainText(
      "SNAP 2024, denied (appealed 2025)",
    );
  });

  test("case with no linked intake session shows the empty state", async ({ page }) => {
    await page.goto("/cases/case-1043/intake");
    await expect(page.getByTestId("intake-empty")).toBeVisible();
    await expect(page.getByTestId("intake-session-summary")).toHaveCount(0);
    await expect(page.getByTestId("intake-confirm-grid")).toHaveCount(0);
  });

  test("session without captured consent is flagged before transcription", async ({ page }) => {
    await page.goto("/cases/case-1045/intake");
    await expect(page.getByTestId("intake-session-summary")).toBeVisible();
    await expect(page.getByTestId("intake-consent")).toContainText(/not captured/i);
  });

  test("returns to the underlying case file", async ({ page }) => {
    await page.goto(INTAKE_URL);
    await page.getByTestId("intake-back-to-case").click();
    await expect(page).toHaveURL(/\/cases\/case-1042$/);
    await expect(page.getByTestId("case-detail")).toBeVisible();
  });
});
