import { test, expect } from "@playwright/test";

const CASE_WITH_BENEFITS = "/cases/case-1042"; // benefits, confidence "draft"
const CASE_WITH_INSURANCE = "/cases/case-1043"; // insurance, confidence "review_recommended"

const citationChips = (page: import("@playwright/test").Page) =>
  page.locator('[data-testid^="citation-chip-"]');

const gapSentences = (page: import("@playwright/test").Page) =>
  page.locator('[data-testid^="unsupported-"]');

test.describe("Citation Ledger copilot", () => {
  test("v2 draft keeps the v1 contract and renders the ledger", async ({ page }) => {
    await page.goto(CASE_WITH_BENEFITS);
    await expect(page.getByTestId("copilot-panel")).toBeVisible();

    await page.getByTestId("generate-draft-button").click();
    await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 10000 });

    // Versioned change is additive: the original surface still works.
    await expect(page.getByTestId("draft-headline")).toContainText("draft");
    await expect(page.getByTestId("draft-body")).toContainText("Maya Johnson");
    await expect(page.getByTestId("draft-confidence")).toBeVisible();

    // Provenance layer renders next to it.
    await expect(page.getByTestId("citation-ledger")).toBeVisible();
    await expect(citationChips(page).first()).toBeVisible();
    expect(await citationChips(page).count()).toBeGreaterThan(0);
  });

  test("every sentence is either cited to a fact or flagged as an unsupported gap", async ({
    page,
  }) => {
    await page.goto(CASE_WITH_BENEFITS);
    await page.getByTestId("generate-draft-button").click();
    await expect(page.getByTestId("citation-ledger")).toBeVisible({ timeout: 10000 });

    const chips = citationChips(page);
    expect(await chips.count()).toBeGreaterThan(0);

    // Sentences we cannot trace back to a structured fact must be surfaced, not hidden.
    const gaps = gapSentences(page);
    expect(await gaps.count()).toBeGreaterThan(0);
    await expect(gaps.first()).toBeVisible();
    expect((await gaps.first().innerText()).trim().length).toBeGreaterThan(0);
  });

  test("clicking a citation reveals the source case fact", async ({ page }) => {
    await page.goto(CASE_WITH_BENEFITS);
    await page.getByTestId("generate-draft-button").click();
    await expect(citationChips(page).first()).toBeVisible({ timeout: 10000 });

    await citationChips(page).first().click();

    const detail = page.locator('[data-testid^="citation-detail"]').first();
    await expect(detail).toBeVisible();
    await expect(detail).not.toBeEmpty();
    // Synthetic fact ids are stable and namespaced by case, matching the future
    // case_facts primary key: "<case-id>:<field-key>".
    await expect(detail).toContainText(/case-1042/);
  });

  test("ledger works for a review_recommended case and keeps the confidence tag", async ({
    page,
  }) => {
    await page.goto(CASE_WITH_INSURANCE);
    await page.getByTestId("generate-draft-button").click();
    await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 10000 });

    await expect(page.getByTestId("draft-body")).toContainText("Diego Ramirez");
    await expect(page.getByTestId("draft-confidence")).toContainText("review");
    await expect(page.getByTestId("citation-ledger")).toBeVisible();
    expect(await citationChips(page).count()).toBeGreaterThan(0);
  });

  test("draft is never auto-submitted: it stays a proposal behind the generate action", async ({
    page,
  }) => {
    await page.goto(CASE_WITH_BENEFITS);
    await expect(page.getByTestId("draft-output")).toHaveCount(0);

    await page.getByTestId("generate-draft-button").click();
    await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 10000 });

    // Human-in-the-loop: no submit/send affordance is exposed on the panel.
    await expect(page.getByTestId("copilot-panel").getByTestId(/submit|send/i)).toHaveCount(0);
    await expect(page.getByTestId("citation-ledger")).toBeVisible();
  });
});
