import { test, expect, type Page } from "@playwright/test";

/**
 * Rulepack Radar — per-case exposure diff when a payer/agency rule changes.
 *
 * The exposure values (pinned version vs. current version, diff lines) are
 * resolved by the pure helpers in `src/lib/rules.ts` on the server, so this
 * spec asserts the rendered surface deterministically rather than recomputing
 * anything client-side. Nothing here mutates data — drafts and flags are
 * proposals, CasePilot never files for you.
 */

type Counts = { attention: number; total: number };

async function readAttentionCounts(page: Page): Promise<Counts> {
  const summary = page.getByTestId("radar-attention-count");
  await expect(summary).toBeVisible();
  const text = (await summary.textContent()) ?? "";
  const match = /(\d+)\s+of\s+(\d+)\s+need attention/.exec(text);
  expect(match, `unexpected attention summary: "${text}"`).not.toBeNull();
  return { attention: Number(match![1]), total: Number(match![2]) };
}

test.describe("Rulepack Radar", () => {
  test("renders on the case detail page and is scoped to the case", async ({ page }) => {
    await page.goto("/cases/case-1042");
    await expect(page.getByTestId("case-detail")).toBeVisible();

    const radar = page.getByTestId("rulepack-radar");
    await expect(radar).toBeVisible();
    await expect(radar).toHaveAttribute("data-case-id", "case-1042");
    await expect(radar).toContainText("Rulepack Radar");
    // Human-in-the-loop invariant is stated on the surface itself.
    await expect(radar).toContainText("never files for you");
  });

  test("attention summary reports a numeric count within the rule total", async ({ page }) => {
    await page.goto("/cases/case-1042");
    await expect(page.getByTestId("rulepack-radar")).toBeVisible();

    const { attention, total } = await readAttentionCounts(page);
    expect(Number.isInteger(attention)).toBe(true);
    expect(Number.isInteger(total)).toBe(true);
    expect(total).toBeGreaterThan(0);
    expect(attention).toBeGreaterThanOrEqual(0);
    expect(attention).toBeLessThanOrEqual(total);
  });

  test("filter toggles between all rules and needs-attention views", async ({ page }) => {
    await page.goto("/cases/case-1042");
    await expect(page.getByTestId("rulepack-radar")).toBeVisible();

    const all = page.getByTestId("radar-filter-all");
    const needsAttention = page.getByTestId("radar-filter-attention");

    // Default view: all rules.
    await expect(all).toBeVisible();
    await expect(needsAttention).toBeVisible();
    await expect(all).toHaveAttribute("aria-pressed", "true");
    await expect(needsAttention).toHaveAttribute("aria-pressed", "false");

    const before = await readAttentionCounts(page);

    await needsAttention.click();
    await expect(needsAttention).toHaveAttribute("aria-pressed", "true");
    await expect(all).toHaveAttribute("aria-pressed", "false");
    // Swapping the view never recomputes or alters the underlying exposure set.
    await expect(page.getByTestId("radar-attention-count")).toHaveText(
      new RegExp(`^${before.attention}\\s+of\\s+${before.total}\\s+need attention$`),
    );

    await all.click();
    await expect(all).toHaveAttribute("aria-pressed", "true");
    await expect(needsAttention).toHaveAttribute("aria-pressed", "false");

    const after = await readAttentionCounts(page);
    expect(after).toEqual(before);
  });

  test("radar is reachable by navigating a seeded case from the list", async ({ page }) => {
    await page.goto("/cases");
    await expect(page.getByTestId("cases-page")).toBeVisible();
    await page.getByTestId("case-card-case-1042").click();

    await expect(page.getByTestId("case-detail")).toBeVisible();
    await expect(page.getByTestId("rulepack-radar")).toBeVisible();
    await expect(page.getByTestId("rulepack-radar")).toHaveAttribute("data-case-id", "case-1042");
  });

  test("each seeded case renders its own radar alongside the existing checklist", async ({ page }) => {
    const ids = ["case-1043", "case-1044", "case-1045"];

    for (const id of ids) {
      await page.goto(`/cases/${id}`);
      await expect(page.getByTestId("case-detail")).toBeVisible();

      const radar = page.getByTestId("rulepack-radar");
      await expect(radar).toBeVisible();
      await expect(radar).toHaveAttribute("data-case-id", id);

      const { attention, total } = await readAttentionCounts(page);
      expect(attention).toBeLessThanOrEqual(total);

      // Radar is additive: the pre-existing checklist surface still renders.
      await expect(page.getByTestId("case-checklist")).toBeVisible();
      await expect(page.getByTestId("checklist-progress")).toBeVisible();
    }
  });

  test("copilot draft generation still works with the radar present", async ({ page }) => {
    await page.goto("/cases/case-1042");
    await expect(page.getByTestId("rulepack-radar")).toBeVisible();
    await expect(page.getByTestId("copilot-panel")).toBeVisible();

    await page.getByTestId("generate-draft-button").click();
    await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("draft-headline")).toContainText("draft");
    await expect(page.getByTestId("draft-body")).toContainText("Maya Johnson");
    await expect(page.getByTestId("draft-confidence")).toBeVisible();

    // Generating a draft is a proposal only — the radar/exposure surface is untouched.
    await expect(page.getByTestId("rulepack-radar")).toBeVisible();
    await expect(page.getByTestId("rulepack-radar")).toHaveAttribute("data-case-id", "case-1042");
  });
});
