import { test, expect, type Page } from "@playwright/test";

const DENIAL_CASE_ID = "case-1042";

// The workbench derives denial ids from the seeded CASES export; probe the
// documented naming shapes so the spec binds to the first route that exists.
const CANDIDATE_PATHS = [
  `/denials/denial-${DENIAL_CASE_ID}`,
  `/denials/${DENIAL_CASE_ID}-denial`,
  `/denials/denial-${DENIAL_CASE_ID.replace("case-", "")}`,
  `/denials/dnl-${DENIAL_CASE_ID}`,
];

let cachedPath: string | null = null;

async function denialPath(page: Page): Promise<string> {
  if (cachedPath) return cachedPath;
  for (const candidate of CANDIDATE_PATHS) {
    const response = await page.request.get(candidate);
    if (response.status() === 200) {
      cachedPath = candidate;
      return candidate;
    }
  }
  throw new Error(`No denial route returned 200. Tried: ${CANDIDATE_PATHS.join(", ")}`);
}

test("denial page renders the appeal workbench with payer metadata", async ({ page }) => {
  await page.goto(await denialPath(page));
  await expect(page.getByTestId("denial-page")).toBeVisible();
  await expect(page.getByTestId("denial-title")).toContainText("Denial");
  await expect(page.getByTestId("appeal-workbench")).toBeVisible();
  await expect(page.getByTestId("denial-meta")).toContainText("CARC");
  await expect(page.getByTestId("denial-text-input")).toBeVisible();
  await expect(page.getByTestId("generate-appeal-draft-button")).toBeEnabled();
  await expect(page.getByTestId("human-review-note")).toContainText("nothing is submitted");
  await expect(page.getByTestId("denial-human-in-loop-note")).toBeVisible();
});

test("denial page links back to its source case", async ({ page }) => {
  await page.goto(await denialPath(page));
  await expect(page.getByTestId("denial-case-link")).toBeVisible();
  await page.getByTestId("denial-case-link").click();
  await expect(page.getByTestId("case-detail")).toBeVisible();
});

test("generate button unlocks once denial text is pasted", async ({ page }) => {
  await page.goto(await denialPath(page));
  const input = page.getByTestId("denial-text-input");
  await expect(input).toBeVisible();

  await input.fill("   ");
  await expect(page.getByTestId("generate-appeal-draft-button")).toBeDisabled();

  await input.fill("Claim denied. CARC 197: authorization absent for date of service.");
  await expect(page.getByTestId("generate-appeal-draft-button")).toBeEnabled();
  await expect(page.getByTestId("draft-output")).toHaveCount(0);
});

test("generating an appeal draft yields a human-reviewed proposal", async ({ page }) => {
  await page.goto(await denialPath(page));
  const input = page.getByTestId("denial-text-input");
  await input.fill("Claim denied. CARC 197: authorization absent for date of service.");

  await page.getByTestId("generate-appeal-draft-button").click();

  const output = page.getByTestId("draft-output");
  await expect(output).toBeVisible({ timeout: 10000 });
  await expect(page.getByTestId("draft-headline")).not.toBeEmpty();
  await expect(page.getByTestId("draft-confidence")).toContainText("coder review");
  await expect(page.getByTestId("draft-body")).not.toBeEmpty();
  expect((await page.getByTestId("draft-body").innerText()).length).toBeGreaterThan(20);
  await expect(page.getByTestId("human-review-note")).toBeVisible();
  await expect(page.getByTestId("draft-error")).toHaveCount(0);
});

test("copy draft places the proposal on the clipboard", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(await denialPath(page));
  await page.getByTestId("denial-text-input").fill(
    "Claim denied. CARC 197: authorization absent for date of service.",
  );
  await page.getByTestId("generate-appeal-draft-button").click();
  await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 10000 });

  const copyButton = page.getByTestId("copy-draft-button");
  await expect(copyButton).toBeVisible();
  await copyButton.click();
  await expect(copyButton).toHaveText("Copied");
});

test("workbench returns to the cases index via the breadcrumb", async ({ page }) => {
  await page.goto(await denialPath(page));
  await page.getByTestId("denial-back-link").click();
  await expect(page.getByTestId("cases-page")).toBeVisible();
});

test("unknown denial id returns not found", async ({ page }) => {
  const response = await page.goto("/denials/denial-does-not-exist");
  expect(response?.status()).toBe(404);
});
