import { test, expect, type Page } from "@playwright/test";

const CASE_ID = "case-1042";
const OPEN_BENEFITS_CASE = `rescreen-case-${CASE_ID}`;

/** The memo body is rendered as text inside the rescreen panel (pre/div); match on its
 *  deterministic sentence rather than guessing inner markup. */
async function expectMemoForVersion(page: Page, version: string) {
  const panel = page.getByTestId("rescreen-panel");
  await expect(panel).toContainText(
    new RegExp(`(Initial screen|Outcome unchanged|Outcome FLIPPED) under rule set v?${version}`),
    { timeout: 15000 },
  );
}

test.describe("rule-release re-screen", () => {
  test("caseload lists only open benefits cases and opens the re-screen panel", async ({ page }) => {
    await page.goto("/eligibility");

    await expect(page.getByTestId("eligibility-page")).toBeVisible();
    await expect(page.getByTestId("rescreen-caseload")).toBeVisible();

    // case-1042 is benefits + in_review, so it is in the re-screen caseload.
    await expect(page.getByTestId(OPEN_BENEFITS_CASE)).toBeVisible();

    // case-1045 is immigration/intake and must not appear in a benefits caseload.
    await expect(page.getByTestId("rescreen-case-case-1045")).toHaveCount(0);

    await expect(page.getByTestId("rescreen-panel")).toBeVisible();
    await expect(page.getByTestId("rescreen-ruleset-select")).toBeVisible();
    await expect(page.getByTestId("rescreen-run-button")).toBeVisible();
  });

  test("deep link selects the requested case and evaluates it deterministically", async ({ page }) => {
    await page.goto(`/eligibility?case=${CASE_ID}`);

    await expect(page.getByTestId(OPEN_BENEFITS_CASE)).toBeVisible();
    await expect(page.getByTestId(OPEN_BENEFITS_CASE)).toHaveAttribute("aria-current", "true");

    const select = page.getByTestId("rescreen-ruleset-select");
    const values = await select
      .locator("option")
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    expect(values.length).toBeGreaterThanOrEqual(2);

    const versionOfSelected = await select.locator("option:checked").innerText();
    const version = versionOfSelected.match(/v(\d+)/)?.[1] ?? "";

    const runButton = page.getByTestId("rescreen-run-button");
    await runButton.click();
    await expect(runButton).toBeEnabled({ timeout: 15000 });
    await expectMemoForVersion(page, version);

    // Deterministic core: the memo carries the result hash for drift detection.
    await expect(page.getByTestId("rescreen-panel")).toContainText(/Result hash: \S+/);
  });

  test("re-screening under a second rule-set version produces a diff proposal, not a filing", async ({ page }) => {
    await page.goto(`/eligibility?case=${CASE_ID}`);

    const select = page.getByTestId("rescreen-ruleset-select");
    const values = await select
      .locator("option")
      .evaluateAll((opts) => opts.map((o) => (o as HTMLOptionElement).value));
    expect(values.length).toBeGreaterThanOrEqual(2);

    const runButton = page.getByTestId("rescreen-run-button");
    const panel = page.getByTestId("rescreen-panel");

    // First run against the oldest version in the fixture.
    await select.selectOption(values[0]!);
    const firstVersion = (await select.locator("option:checked").innerText()).match(/v(\d+)/)?.[1] ?? "";
    await runButton.click();
    await expect(runButton).toBeEnabled({ timeout: 15000 });
    await expectMemoForVersion(page, firstVersion);
    await expect(panel).toContainText("RE-SCREEN CHANGE MEMO - DRAFT");

    // Re-screen the same case under the newest released version.
    await select.selectOption(values[values.length - 1]!);
    const secondVersion = (await select.locator("option:checked").innerText()).match(/v(\d+)/)?.[1] ?? "";
    await runButton.click();
    await expect(runButton).toBeEnabled({ timeout: 15000 });

    // Either the outcome held or it flipped under the new rule release; both must be explained.
    await expect(panel).toContainText(
      new RegExp(`Outcome (unchanged|FLIPPED) under rule set v?${secondVersion}`),
      { timeout: 15000 },
    );
    await expect(panel).toContainText(/Result hash: \S+/);
  });

  test("human-in-the-loop: sending is never available automatically", async ({ page }) => {
    await page.goto(`/eligibility?case=${CASE_ID}`);
    await expect(page.getByTestId("rescreen-panel")).toBeVisible();

    const sendButton = page.getByTestId("rescreen-send-button");
    await expect(sendButton).toBeVisible();
    await expect(sendButton).toBeDisabled();
    await expect(sendButton).toHaveAttribute("title", /Human approval required/i);

    await page.getByTestId("rescreen-run-button").click();
    await expect(page.getByTestId("rescreen-run-button")).toBeEnabled({ timeout: 15000 });

    // A generated draft memo does not unlock filing.
    await expect(sendButton).toBeDisabled();
  });

  test("switching cases from the caseload keeps a single-case re-screen scope", async ({ page }) => {
    await page.goto("/eligibility");
    await expect(page.getByTestId(OPEN_BENEFITS_CASE)).toBeVisible();

    await page.getByTestId(OPEN_BENEFITS_CASE).click();

    await expect(page.getByTestId("eligibility-page")).toBeVisible();
    await expect(page.getByTestId(OPEN_BENEFITS_CASE)).toHaveAttribute("aria-current", "true");
    await expect(page.getByTestId("rescreen-panel")).toBeVisible();
    await expect(page.getByTestId("rescreen-run-button")).toBeEnabled();
  });
});
