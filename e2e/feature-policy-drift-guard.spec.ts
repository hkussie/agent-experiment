import { test, expect } from "@playwright/test";

test.describe("policy drift guard — draft sentences pinned to policy versions", () => {
  test("copilot panel frames drafts as proposals with pinned citations", async ({ page }) => {
    await page.goto("/cases/case-1042");
    const panel = page.getByTestId("copilot-panel");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("proposals only");
    await expect(panel).toContainText("pinned to the policy version");
    await expect(page.getByTestId("generate-draft-button")).toBeEnabled();
    await expect(page.getByTestId("draft-citations")).toHaveCount(0);
  });

  test("every citable draft sentence is pinned to a policy version", async ({ page }) => {
    await page.goto("/cases/case-1042");
    await page.getByTestId("generate-draft-button").click();

    await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("draft-headline")).toContainText("draft");
    await expect(page.getByTestId("draft-body")).toContainText("Maya Johnson");
    await expect(page.getByTestId("draft-confidence")).toHaveText("draft");

    const citations = page.getByTestId("draft-citations").locator("li");
    await expect(citations.first()).toBeVisible();
    const citationCount = await citations.count();
    expect(citationCount).toBeGreaterThan(0);
    await expect(page.getByTestId(`draft-citation-${citationCount - 1}`)).toBeVisible();

    // one pin per non-empty draft line: the citation set covers the whole body
    const bodyLines = (await page.getByTestId("draft-body").innerText())
      .split("\n")
      .filter((line) => line.trim().length > 0);
    expect(citationCount).toBe(bodyLines.length);
  });

  test("each citation renders a non-empty policy pin and stays stable on re-generate", async ({
    page,
  }) => {
    await page.goto("/cases/case-1042");
    const button = page.getByTestId("generate-draft-button");
    await button.click();

    const firstPin = page.getByTestId("draft-citation-0");
    await expect(firstPin).toBeVisible({ timeout: 15000 });
    const pinnedText = (await firstPin.innerText()).trim();
    expect(pinnedText.length).toBeGreaterThan(0);

    await expect(button).toBeEnabled();
    await button.click();
    await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 15000 });
    await expect(button).toBeEnabled();

    // re-generating must resolve to the same immutable policy version for sentence 0
    expect((await page.getByTestId("draft-citation-0").innerText()).trim()).toBe(pinnedText);
  });

  test("insurance appeal draft is flagged for review and still pinned", async ({ page }) => {
    await page.goto("/cases/case-1043");
    await page.getByTestId("generate-draft-button").click();

    await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("draft-confidence")).toHaveText("review_recommended");
    await expect(page.getByTestId("draft-body")).toContainText("Diego Ramirez");
    await expect(page.getByTestId("draft-citations").locator("li").first()).toBeVisible();
  });

  test("draft stays human-in-the-loop: nothing is submitted anywhere", async ({ page }) => {
    await page.goto("/cases/case-1045");
    await page.getByTestId("generate-draft-button").click();
    await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 15000 });
    await expect(page.getByTestId("draft-body")).toContainText("Ama Osei");
    await expect(page.getByTestId("draft-confidence")).toHaveText("review_recommended");
    await expect(page.getByTestId("copilot-panel").getByRole("button")).toHaveCount(1);
    await expect(page.getByTestId("draft-error")).toHaveCount(0);
  });
});
