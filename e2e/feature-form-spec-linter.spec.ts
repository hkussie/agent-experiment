import { test, expect } from "@playwright/test";

const PACKET_CARD = '[data-testid^="packet-card-"]';

async function readStat(page: import("@playwright/test").Page, testId: string): Promise<number> {
  const text = await page.getByTestId(testId).innerText();
  const match = text.match(/\d+/);
  expect(match, `stat ${testId} should contain a number`).not.toBeNull();
  return Number(match![0]);
}

test.describe("form spec linter", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/packets");
    await expect(page.getByTestId("packets-page")).toBeVisible();
  });

  test("packet linter page renders heading, determinism note and stats", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: "Packet spec linter" }),
    ).toBeVisible();
    await expect(page.getByText(/no model calls/i)).toBeVisible();
    await expect(page.getByText(/nothing auto-submitted/i)).toBeVisible();

    await expect(page.getByTestId("packet-stat-total")).toBeVisible();
    await expect(page.getByTestId("packet-stat-ready")).toBeVisible();
    await expect(page.getByTestId("packet-stat-blocked")).toBeVisible();
  });

  test("summary stats reconcile with the rendered packet cards", async ({ page }) => {
    const cards = page.locator(PACKET_CARD);
    const cardCount = await cards.count();
    expect(cardCount).toBeGreaterThan(0);

    const total = await readStat(page, "packet-stat-total");
    const ready = await readStat(page, "packet-stat-ready");
    const blocked = await readStat(page, "packet-stat-blocked");

    // Total equals the number of packets listed.
    expect(total).toBe(cardCount);
    // Any remaining packets are "unscoped" (no pinned spec), so ready + blocked <= total.
    expect(ready + blocked).toBeLessThanOrEqual(total);
    expect(ready).toBeGreaterThanOrEqual(0);
    expect(blocked).toBeGreaterThanOrEqual(0);
  });

  test("every packet card pins its identity and shows a verdict", async ({ page }) => {
    const cards = page.locator(PACKET_CARD);
    const count = await cards.count();
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < count; i++) {
      const card = cards.nth(i);
      await expect(card).toBeVisible();

      // Card id is packet-card-<id>; the name node is packet-name-<id> and shows the id.
      const cardTestId = await card.getAttribute("data-testid");
      expect(cardTestId).not.toBeNull();
      const packetId = cardTestId!.replace("packet-card-", "");
      expect(packetId.length).toBeGreaterThan(0);

      await expect(page.getByTestId(`packet-name-${packetId}`)).toHaveText(packetId);

      // Each packet surfaces a deterministic verdict from the linter.
      await expect(card).toContainText(/ready|blocked|unscoped/i);
    }
  });
});
