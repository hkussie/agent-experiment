import { test, expect } from "@playwright/test";

const CASE_IDS = ["case-1042", "case-1043", "case-1044", "case-1045"] as const;
const PRIMARY_CASE = "case-1042";

const preauditPath = (id: string) => `/cases/${id}/preaudit`;

test.describe("span-bound code pre-audit", () => {
  test("pre-audit workspace renders with summary and one linked note per ingested document", async ({
    page,
  }) => {
    await page.goto(preauditPath(PRIMARY_CASE));

    await expect(page.getByTestId("preaudit-page")).toBeVisible();
    await expect(page.getByTestId("preaudit-title")).toContainText("Span-bound pre-audit");
    await expect(page.getByTestId("preaudit-title")).toContainText("SNAP redetermination");
    await expect(page.getByTestId("preaudit-summary")).toBeVisible();
    await expect(page.getByText(/Nothing is submitted to a payer/i)).toBeVisible();

    const docCount = page.getByTestId("preaudit-document-count");
    await expect(docCount).toBeVisible();
    const raw = (await docCount.innerText()).trim();
    expect(raw).toMatch(/^\d+$/);

    // Every ingested document for the case is rendered as a stored-note panel.
    await expect(page.getByTestId("preaudit-note-text")).toHaveCount(Number(raw));
  });

  test("resolvable citations are rendered as non-empty span marks inside the server-held note", async ({
    page,
  }) => {
    let verifiedCase: string | null = null;

    for (const id of CASE_IDS) {
      await page.goto(preauditPath(id));

      const notes = page.getByTestId("preaudit-note-text");
      if ((await notes.count()) === 0) continue;

      const marks = page.locator('[data-testid^="span-mark-"]');
      if ((await marks.count()) === 0) continue;

      verifiedCase = id;
      const noteText = await notes.first().innerText();
      const markCount = await marks.count();

      for (let i = 0; i < markCount; i++) {
        const mark = marks.nth(i);
        const quote = (await mark.innerText()).trim();
        expect(quote.length).toBeGreaterThan(0);
        expect(noteText).toContain(quote);

        const tid = await mark.getAttribute("data-testid");
        expect(tid).toMatch(/^span-mark-\S+$/);
      }

      break;
    }

    expect(
      verifiedCase,
      "expected at least one case whose stored note has a resolvable span-bound citation",
    ).not.toBeNull();
  });

  test("back link returns to the case detail page", async ({ page }) => {
    await page.goto(preauditPath(PRIMARY_CASE));
    await page.getByTestId("preaudit-back-link").click();

    await expect(page).toHaveURL(new RegExp(`/cases/${PRIMARY_CASE}$`));
    await expect(page.getByTestId("case-detail")).toBeVisible();
  });

  test("unknown case id returns not found", async ({ page }) => {
    const response = await page.goto(preauditPath("case-does-not-exist"));
    expect(response?.status()).toBe(404);
  });
});
