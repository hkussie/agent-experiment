import { test, expect } from "@playwright/test";

const CASE_ID = "case-1";

test.describe("Register Guard — rubric critique + revision memory", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/cases/${CASE_ID}`);
    await expect(page.getByTestId("case-detail")).toBeVisible();
    await expect(page.getByTestId("register-guard")).toBeVisible();
  });

  test("panel surfaces the document-type rubric for the case", async ({ page }) => {
    await expect(page.getByTestId("rubric")).toBeVisible();
    const items = page.getByTestId("rubric-item");
    expect(await items.count()).toBeGreaterThan(0);
    await expect(items.first()).toBeVisible();
  });

  test("critique is advisory and never offers a submit path", async ({ page }) => {
    await expect(page.getByTestId("register-guard-advisory")).toBeVisible();
    await page.getByTestId("generate-draft").click();
    await expect(page.getByTestId("critique")).toBeVisible();
    await expect(page.getByTestId("critique-item").first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: /submit|file document|send/i }),
    ).toHaveCount(0);
  });

  test("generates a draft then scores it against the rubric", async ({ page }) => {
    await expect(page.getByTestId("draft-panel")).toHaveCount(0);
    await page.getByTestId("generate-draft").click();
    await expect(page.getByTestId("draft-editor")).toBeVisible();
    await expect(page.getByTestId("draft-editor")).not.toHaveValue("");
    await expect(page.getByTestId("rubric-score")).toBeVisible();
  });

  test("editing the draft measures edit distance and saves a revision", async ({
    page,
  }) => {
    await page.getByTestId("generate-draft").click();
    const editor = page.getByTestId("draft-editor");
    const original = await editor.inputValue();
    await editor.fill(`${original} Additional analysis from the worker.`);
    await expect(page.getByTestId("edit-distance")).not.toHaveText("0");
    await page.getByTestId("save-revision").click();
    await expect(page.getByTestId("revision-item")).toHaveCount(1);
    await expect(page.getByTestId("revision-item").first()).toContainText(
      /edit distance \d+/,
    );
  });

  test("revision memory accumulates sequentially on the case", async ({ page }) => {
    await page.getByTestId("generate-draft").click();
    const editor = page.getByTestId("draft-editor");

    await editor.fill(`${await editor.inputValue()} First worker edit.`);
    await page.getByTestId("save-revision").click();
    await expect(page.getByTestId("revision-item")).toHaveCount(1);

    await editor.fill(`${await editor.inputValue()} Second worker edit.`);
    await page.getByTestId("save-revision").click();
    await expect(page.getByTestId("revision-item")).toHaveCount(2);
    await expect(page.getByTestId("revision-item").nth(1)).toContainText(
      "Revision 2",
    );
  });
});
