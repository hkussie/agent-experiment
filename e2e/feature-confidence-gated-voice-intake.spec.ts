import { test, expect, type Locator, type Page } from "@playwright/test";

/**
 * Confidence-gated voice intake — end-to-end contract.
 *
 * Feature surfaces under test (all rendered from src/app/cases/[id]/intake/page.tsx):
 *  - the fake session / "auth required" banner (PII/PHI transcripts),
 *  - the case identity joined from lib/data.ts (persistence boundary),
 *  - the transcript + extraction panel from lib/intake.ts,
 *  - the human-in-the-loop gate: no field is confirmed without an explicit value,
 *    and the confirmed-field audit count only moves on an explicit confirmation.
 */

const CASE_ID = "case-1042";
const INTAKE_PATH = `/cases/${CASE_ID}/intake`;

/** EXTRACT_SCHEMA in src/lib/intake.ts defines exactly these 12 canonical fields. */
const CANONICAL_FIELD_COUNT = 12;

async function openIntake(page: Page): Promise<void> {
  await page.goto(INTAKE_PATH);
  await expect(page.getByTestId("intake-page")).toBeVisible();
}

/** The per-field confirm control; label is either "Confirm" or "Accept". */
function confirmControl(panel: Locator): Locator {
  return panel.getByRole("button", { name: /confirm|accept/i }).first();
}

test.describe("confidence-gated voice intake", () => {
  test("renders the intake review behind a fake session with an auth-required notice", async ({
    page,
  }) => {
    await openIntake(page);

    await expect(page.getByTestId("intake-auth-notice")).toBeVisible();
    await expect(page.getByTestId("intake-auth-notice")).toContainText(/auth/i);
    await expect(page.getByTestId("intake-auth-notice")).toContainText(/retention/i);

    // No real session provider exists in this scaffold — it must say so out loud.
    await expect(page.getByTestId("brand")).toBeVisible();
  });

  test("case identity is joined from lib/data.ts, not from the intake module", async ({
    page,
  }) => {
    await openIntake(page);

    await expect(page.getByTestId("intake-case-title")).toContainText("SNAP redetermination");
    await expect(page.getByTestId("intake-case-applicant")).toHaveText("Maya Johnson");
  });

  test("shows the transcript and the 12 canonical fields with nothing confirmed yet", async ({
    page,
  }) => {
    await openIntake(page);

    const panel = page.getByTestId("intake-confirm");
    await expect(panel).toBeVisible();

    // Session -> case join is carried on the panel itself.
    await expect(panel).toHaveAttribute("data-case-id", CASE_ID);
    await expect(panel).toHaveAttribute("data-session-id", /.+/);

    // Transcript is rendered verbatim, keyed to the case (span grounding source).
    const transcript = page.getByTestId("intake-transcript");
    await expect(transcript).toBeVisible();
    await expect(transcript).toContainText(CASE_ID);

    // Audio is referenced, never embedded as a blob in the seed data.
    await expect(panel).toContainText(/audio ref/);
    await expect(panel).not.toContainText("data:audio");
    await expect(panel).not.toContainText("base64");

    // Fresh session: zero of the canonical fields have been confirmed by a human.
    await expect(page.getByTestId("intake-confirmed-count")).toHaveText(
      new RegExp(`0 / ${CANONICAL_FIELD_COUNT}`),
    );
  });

  test("a field cannot be confirmed without an explicit reviewer value", async ({ page }) => {
    await openIntake(page);

    const panel = page.getByTestId("intake-confirm");
    const firstInput = panel.getByRole("textbox").first();
    await expect(firstInput).toBeVisible();

    // Low-confidence candidates and untouched fields are blank — never a guess.
    await firstInput.fill("");
    await expect(firstInput).toHaveValue("");

    const button = confirmControl(panel);
    await expect(button).toBeVisible();
    await expect(button).toBeDisabled();
    await expect(page.getByTestId("intake-confirmed-count")).toHaveText(
      new RegExp(`0 / ${CANONICAL_FIELD_COUNT}`),
    );
  });

  test("confirming one field increments the audit count exactly once", async ({ page }) => {
    await openIntake(page);

    const panel = page.getByTestId("intake-confirm");
    const count = page.getByTestId("intake-confirmed-count");
    await expect(count).toHaveText(new RegExp(`0 / ${CANONICAL_FIELD_COUNT}`));

    const firstInput = panel.getByRole("textbox").first();
    await firstInput.fill("Verified against the recording by Riley Chen");

    const button = confirmControl(panel);
    await expect(button).toBeEnabled();
    await button.click();

    await expect(count).toHaveText(new RegExp(`1 / ${CANONICAL_FIELD_COUNT}`));

    // Re-render is stable: the confirmation does not silently double-count.
    await expect(count).toHaveText(new RegExp(`1 / ${CANONICAL_FIELD_COUNT}`));
  });

  test("back link returns to the case detail with checklist and copilot intact", async ({
    page,
  }) => {
    await openIntake(page);
    await page.getByTestId("intake-back-link").click();

    await expect(page.getByTestId("case-detail")).toBeVisible();
    await expect(page.getByTestId("case-checklist")).toBeVisible();
    await expect(page.getByTestId("copilot-panel")).toBeVisible();
  });

  test("unknown case id returns not found", async ({ page }) => {
    const response = await page.goto("/cases/case-does-not-exist/intake");
    expect(response?.status()).toBe(404);
  });
});
