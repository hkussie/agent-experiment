import { test, expect, type Page } from "@playwright/test";

/**
 * Citation-Ledger Drafts — "no unsupported sentence ships".
 *
 * Invariants verified end to end:
 *  1. Every generated draft block is either backed by at least one citation chip
 *     (sourceId references seeded in lib/data.ts SOURCES) or explicitly gated as
 *     "unverified — no source".
 *  2. The rendered `unsupported-count` badge agrees with the blocks that actually
 *     lack a citation (the gate can be trusted, not just displayed).
 *  3. Drafts remain proposals: generating never submits anything and panel state is
 *     scoped to the open case.
 */

const CITED_CASE = "case-1042"; // benefits → "draft" confidence
const REVIEW_CASE = "case-1043"; // insurance → "review_recommended" confidence
const EMPTY_CASE = "case-1045"; // immigration, no draft until generated

function draftBlocks(page: Page) {
  // Matches draft-block-0, draft-block-1, … but not draft-block-text-0.
  return page.getByTestId(/^draft-block-\d+$/);
}

async function openLedger(page: Page, caseId: string) {
  await page.goto(`/cases/${caseId}`);
  await expect(page.getByTestId("case-detail")).toBeVisible();
  await expect(page.getByTestId("copilot-panel")).toBeVisible();
  await page.getByTestId("generate-draft-button").click();
  await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 15000 });
}

async function ledgerCount(page: Page): Promise<number> {
  const text = await page.getByTestId("unsupported-count").innerText();
  const parsed = Number(text.match(/(\d+)/)?.[1] ?? NaN);
  expect(Number.isNaN(parsed)).toBe(false);
  return parsed;
}

test("copilot panel opens in citation-ledger mode with nothing generated yet", async ({ page }) => {
  await page.goto(`/cases/${CITED_CASE}`);

  const panel = page.getByTestId("copilot-panel");
  await expect(panel).toBeVisible();
  await expect(panel).toContainText(/citation/i);
  await expect(panel).toContainText(/nothing is submitted/i);
  await expect(page.getByTestId("generate-draft-button")).toBeEnabled();
  await expect(page.getByTestId("draft-output")).toHaveCount(0);
});

test("every draft block is cited or gated, and the unsupported count matches", async ({ page }) => {
  await openLedger(page, CITED_CASE);

  await expect(page.getByTestId("draft-body")).toBeVisible();
  await expect(page.getByTestId("unsupported-count")).toHaveText(/\d+ unsupported sentence/);

  const blocks = draftBlocks(page);
  const total = await blocks.count();
  expect(total).toBeGreaterThan(0);

  let uncited = 0;

  for (let i = 0; i < total; i++) {
    const block = page.getByTestId(`draft-block-${i}`);
    await expect(block).toBeVisible();

    const text = page.getByTestId(`draft-block-text-${i}`);
    await expect(text).toBeVisible();
    await expect(text).not.toBeEmpty();

    const unsupportedBadge = page.getByTestId(`block-unsupported-${i}`);
    const citations = block.locator('[data-testid*="citation"]');

    if ((await unsupportedBadge.count()) > 0) {
      // Uncited block: visibly gated out of "ready".
      uncited += 1;
      await expect(unsupportedBadge).toBeVisible();
      await expect(unsupportedBadge).toContainText(/no source/i);
      expect(await citations.count()).toBe(0);
    } else {
      // Cited block: at least one source reference rendered alongside the sentence.
      expect(await citations.count()).toBeGreaterThan(0);
      const firstCitation = citations.first();
      await expect(firstCitation).toBeVisible();
      expect((await firstCitation.innerText()).trim().length).toBeGreaterThan(0);
    }
  }

  expect(await ledgerCount(page)).toBe(uncited);
});

test("benefits draft is tagged as a draft and fills applicant data", async ({ page }) => {
  await openLedger(page, CITED_CASE);

  await expect(page.getByTestId("draft-headline")).toContainText("Benefits redetermination packet");
  await expect(page.getByTestId("draft-headline")).toContainText("draft");
  await expect(page.getByTestId("draft-confidence")).toHaveText(/draft/i);
  await expect(page.getByTestId("draft-body")).toContainText("Maya Johnson");
});

test("insurance draft is flagged review recommended and still carries a ledger", async ({ page }) => {
  await openLedger(page, REVIEW_CASE);

  await expect(page.getByTestId("draft-confidence")).toHaveText(/review recommended/i);
  await expect(page.getByTestId("draft-body")).toContainText("Diego Ramirez");
  await expect(page.getByTestId("unsupported-count")).toHaveText(/\d+ unsupported sentence/);

  const blocks = draftBlocks(page);
  expect(await blocks.count()).toBeGreaterThan(0);
  expect(await ledgerCount(page)).toBeLessThanOrEqual(await blocks.count());
});

test("regenerating refreshes the ledger deterministically", async ({ page }) => {
  await openLedger(page, CITED_CASE);

  const firstCount = await ledgerCount(page);
  const firstBlocks = await draftBlocks(page).count();
  expect(firstBlocks).toBeGreaterThan(0);

  await page.getByTestId("generate-draft-button").click();
  await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 15000 });

  await expect(page.getByTestId("unsupported-count")).toHaveText(
    new RegExp(`^${firstCount} unsupported sentence`),
  );
  expect(await draftBlocks(page).count()).toBe(firstBlocks);
});

test("draft and ledger state stay scoped to the open case", async ({ page }) => {
  await openLedger(page, CITED_CASE);
  expect(await draftBlocks(page).count()).toBeGreaterThan(0);

  await page.goto(`/cases/${EMPTY_CASE}`);
  await expect(page.getByTestId("case-detail")).toBeVisible();
  await expect(page.getByTestId("copilot-panel")).toBeVisible();
  await expect(page.getByTestId("draft-output")).toHaveCount(0);

  await page.getByTestId("generate-draft-button").click();
  await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 15000 });
  await expect(page.getByTestId("draft-body")).toContainText("Ama Osei");
  await expect(page.getByTestId("unsupported-count")).toHaveText(/\d+ unsupported sentence/);
});
