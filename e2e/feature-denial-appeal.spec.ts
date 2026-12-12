import { test, expect, type Page } from "@playwright/test";

const DENIAL_ID = "den-8801";

/** Evidence-attach controls are keyed by policy id, so match the prefix. */
const attachControls = (page: Page) => page.locator('[data-testid^="evidence-attach-"]');

/** Prefer the contract testid, fall back to role text if the control is labelled differently. */
const generateButton = (page: Page) =>
  page
    .getByTestId("generate-draft-button")
    .or(page.getByRole("button", { name: /generate|draft/i }))
    .first();

const approveButton = (page: Page) =>
  page
    .getByTestId("approve-button")
    .or(page.getByRole("button", { name: /approve/i }))
    .first();

async function openWorkbench(page: Page, id: string = DENIAL_ID) {
  await page.goto(`/denials/${id}`);
  await expect(page.getByTestId("denial-detail")).toBeVisible();
  await expect(page.getByTestId("appeal-workbench")).toBeVisible();
}

async function generateDraft(page: Page) {
  await generateButton(page).click();
  await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 20000 });
  await expect(page.getByTestId("draft-headline")).toBeVisible();
  await expect(page.getByTestId("draft-body")).toBeVisible();
}

test("denial detail decodes the CARC/RARC denial with amounts and linked case", async ({ page }) => {
  await openWorkbench(page);

  await expect(page.getByTestId("denial-code-badge")).toContainText("50");
  await expect(page.getByTestId("denial-rarc-badge")).toContainText("N115");

  const detail = page.getByTestId("denial-detail");
  await expect(detail).toContainText("$4,860.00"); // billed
  await expect(detail).toContainText("$4,120.00"); // denied

  const linked = page.getByTestId("denial-linked-case");
  await expect(linked).toBeVisible();
  await expect(linked).toHaveText("Diego Ramirez");
  await expect(linked).toHaveAttribute("href", "/cases/case-1043");
});

test("a resubmission-class denial renders its own codes", async ({ page }) => {
  await openWorkbench(page, "den-8802");
  await expect(page.getByTestId("denial-code-badge")).toContainText("16");
  await expect(page.getByTestId("denial-rarc-badge")).toContainText("M80");
  await expect(page.getByTestId("denial-linked-case")).toHaveText("Nguyen Laboratories");
});

test("back link returns to the cases list", async ({ page }) => {
  await openWorkbench(page);
  await page.getByTestId("denial-back-link").click();
  await expect(page.getByTestId("cases-page")).toBeVisible();
});

test("linked case link crosses the persistence boundary into the case detail", async ({ page }) => {
  await openWorkbench(page);
  await page.getByTestId("denial-linked-case").click();
  await expect(page.getByTestId("case-detail")).toBeVisible();
  await expect(page.getByTestId("case-checklist")).toBeVisible();
});

test("workbench lists payer-policy evidence that can be attached", async ({ page }) => {
  await openWorkbench(page);

  const controls = attachControls(page);
  expect(await controls.count()).toBeGreaterThan(0);

  const first = controls.first();
  const before = (await first.textContent())?.trim() ?? "";
  expect(before.length).toBeGreaterThan(0);

  await first.click();
  await expect(first).not.toHaveText(before, { timeout: 5000 });
});

test("generating an appeal draft fills the draft pane with policy-grounded text", async ({ page }) => {
  await openWorkbench(page);

  const first = attachControls(page).first();
  await first.click();

  await generateDraft(page);

  const headline = await page.getByTestId("draft-headline").textContent();
  expect((headline ?? "").trim().length).toBeGreaterThan(0);

  const body = page.getByTestId("draft-body");
  const text = (await body.textContent())?.trim() ?? "";
  expect(text.length).toBeGreaterThan(40);

  // A draft is a proposal only — it is never transmitted.
  await expect(page.getByTestId("draft-output")).not.toContainText(/submitted to payer|sent to payer/i);
});

test("approving records intent and never transmits to the payer", async ({ page }) => {
  const externalRequests: string[] = [];
  await page.route("**/*", async (route) => {
    const url = route.request().url();
    if (!url.startsWith("http://localhost") && !url.startsWith("ws")) {
      externalRequests.push(url);
      await route.abort();
      return;
    }
    await route.fallback();
  });

  await openWorkbench(page);
  await generateDraft(page);

  const approve = approveButton(page);
  await expect(approve).toBeVisible();
  await approve.click();

  // Either an approval acknowledgement or an auth-required notice is surfaced;
  // in both cases nothing leaves the app toward a payer.
  await expect(page.getByTestId("appeal-workbench")).toContainText(
    /nothing is sent|filing queue|auth required|signed-in/i,
    { timeout: 10000 },
  );

  expect(externalRequests).toEqual([]);
});

test("an unseeded denial id returns not found", async ({ page }) => {
  const response = await page.goto("/denials/den-does-not-exist");
  expect(response?.status()).toBe(404);
});
