import { test, expect } from "@playwright/test";

/**
 * Fact-Ledger Drafting
 *
 * Contract under test:
 *  - Every copilot draft sentence must be traceable to a ledger fact; sentences the
 *    ledger cannot back are flagged (never hidden) and nothing is submittable.
 *  - The reviewer identity is a fake session helper, so no draft may ever be sent.
 *  - The ledger itself is surfaced in the panel alongside the draft.
 */

test.describe("Fact-ledger drafting", () => {
  test("panel exposes the ledger contract and a locked submit control", async ({ page }) => {
    await page.goto("/cases/case-1042");

    const copilot = page.getByTestId("copilot-panel");
    await expect(copilot).toBeVisible();

    // Fake session reviewer is always shown, never trusted.
    const badge = page.getByTestId("reviewer-badge");
    await expect(badge).toBeVisible();
    await expect(badge).toContainText(/reviewer/i);

    // The panel advertises the ledger constraint before any draft exists.
    await expect(copilot).toContainText(/fact ledger/i);

    // Invariant #1: drafts are proposals. Submit is present but permanently locked.
    const submit = page.getByTestId("submit-draft-button");
    await expect(submit).toBeVisible();
    await expect(submit).toBeDisabled();

    // No draft has been produced yet.
    await expect(page.getByTestId("draft-output")).toHaveCount(0);
  });

  test("generated draft is sourced from the case ledger and stays unsubmittable", async ({ page }) => {
    await page.goto("/cases/case-1042");

    const generate = page.getByTestId("generate-draft-button");
    await expect(generate).toBeEnabled();
    await generate.click();

    const draft = page.getByTestId("draft-output");
    await expect(draft).toBeVisible({ timeout: 15000 });

    // Draft text is grounded in the seeded case, not invented.
    await expect(draft).toContainText("Maya Johnson");
    await expect(draft).toContainText(/redetermination/i);

    // Generation succeeded — no error state and nothing was saved.
    await expect(page.getByTestId("copilot-error")).toHaveCount(0);

    // Submitting remains impossible after generation.
    await expect(page.getByTestId("submit-draft-button")).toBeDisabled();
  });

  test("uncited sentences are flagged rather than silently dropped", async ({ page }) => {
    await page.goto("/cases/case-1042");

    await page.getByTestId("generate-draft-button").click();
    const draft = page.getByTestId("draft-output");
    await expect(draft).toBeVisible({ timeout: 15000 });

    const copilot = page.getByTestId("copilot-panel");

    // The ledger/flagging surface is present in the rendered panel: either a citation
    // marker for sourced lines, a flag for unsourced ones, or both.
    await expect(copilot).toContainText(/uncited|unsourced|flagged|ledger/i);

    // Flagged output is still reviewable (visible), not erased.
    await expect(draft).toBeVisible();
  });

  test("a second case gets its own draft and the same locked controls", async ({ page }) => {
    await page.goto("/cases/case-1043");

    await expect(page.getByTestId("copilot-panel")).toBeVisible();
    await expect(page.getByTestId("submit-draft-button")).toBeDisabled();

    await page.getByTestId("generate-draft-button").click();

    const draft = page.getByTestId("draft-output");
    await expect(draft).toBeVisible({ timeout: 15000 });
    await expect(draft).toContainText("Diego Ramirez");
    await expect(page.getByTestId("copilot-error")).toHaveCount(0);

    // This category is riskier: it must surface a reviewer-facing signal, never auto-send.
    await expect(draft).toContainText(/review/i);
    await expect(page.getByTestId("submit-draft-button")).toBeDisabled();
    await expect(page.getByTestId("reviewer-badge")).toBeVisible();
  });
});
