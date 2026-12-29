import { test, expect } from "@playwright/test";

const I864_FIELDS = [
  "sponsor_name",
  "sponsor_status",
  "date_of_birth",
  "household_size",
  "total_income",
];

const CMS1500_FIELDS = [
  "insured_id",
  "patient_dob",
  "service_date",
  "diagnosis_code",
  "total_charge",
];

test.describe("Spec Matrix Compiler — packet surface", () => {
  test("I-864 packet renders the field matrix compiled from the spec", async ({ page }) => {
    await page.goto("/cases/case-1045/packet");

    await expect(page.getByTestId("packet-page")).toBeVisible();
    await expect(page.getByTestId("packet-form-id")).toHaveText("form-i864");
    await expect(page.getByTestId("packet-title")).toContainText("I-485");
    await expect(page.getByTestId("packet-title")).toContainText("Osei");

    for (const key of I864_FIELDS) {
      await expect(page.getByTestId(`packet-field-${key}`)).toBeVisible();
    }

    // Labels come from FieldSpec, not from free text.
    await expect(page.getByTestId("packet-field-sponsor_name")).toContainText(
      "Sponsor full legal name",
    );
    await expect(page.getByTestId("packet-field-total_income")).toContainText(
      "Total household income",
    );

    // Each row exposes a per-field status marker in the evidence column.
    const statusMarkers = page.locator('[data-testid^="field-status-"]');
    expect(await statusMarkers.count()).toBeGreaterThan(0);
  });

  test("enum fields surface their declared allowed values", async ({ page }) => {
    await page.goto("/cases/case-1045/packet");

    const statusRow = page.getByTestId("packet-field-sponsor_status");
    await expect(statusRow).toContainText("enum");
    await expect(statusRow).toContainText("us_citizen");
    await expect(statusRow).toContainText("lawful_permanent_resident");
  });

  test("CMS-1500 packet is selected for the medical billing case", async ({ page }) => {
    await page.goto("/cases/case-1044/packet");

    await expect(page.getByTestId("packet-page")).toBeVisible();
    await expect(page.getByTestId("packet-form-id")).toHaveText("form-cms1500");
    await expect(page.getByTestId("packet-title")).toContainText("Nguyen Labs");
    await expect(page.getByTestId("packet-page")).toContainText("CMS");

    for (const key of CMS1500_FIELDS) {
      await expect(page.getByTestId(`packet-field-${key}`)).toBeVisible();
    }
    await expect(page.getByTestId("packet-field-diagnosis_code")).toContainText("ICD-10");
    await expect(page.getByTestId("packet-field-total_charge")).toContainText("currency");
  });

  test("benefits case still resolves a spec-backed packet", async ({ page }) => {
    await page.goto("/cases/case-1042/packet");

    await expect(page.getByTestId("packet-page")).toBeVisible();
    await expect(page.getByTestId("packet-title")).toContainText("Johnson");
    await expect(page.getByTestId("validation-status")).toBeVisible();
    await expect(page.locator('[data-testid^="packet-field-"]').first()).toBeVisible();
  });

  test("validation status is deterministic and self-consistent", async ({ page }) => {
    await page.goto("/cases/case-1045/packet");

    const status = page.getByTestId("validation-status");
    await expect(status).toBeVisible();

    const first = await status.getAttribute("data-pass");
    expect(first === "true" || first === "false").toBeTruthy();

    if (first === "true") {
      await expect(status).toContainText(/passed/i);
    } else {
      await expect(status).toContainText(/need attention/i);
    }

    // The validator is pure: reloading the same URL cannot flip the verdict.
    await page.reload();
    await expect(page.getByTestId("validation-status")).toBeVisible();
    const second = await page.getByTestId("validation-status").getAttribute("data-pass");
    expect(second).toBe(first);
  });

  test("packet reports how many fields carry a source assertion", async ({ page }) => {
    await page.goto("/cases/case-1045/packet");

    const status = page.getByTestId("validation-status");
    await expect(status).toBeVisible();
    await expect(status).toContainText(/\d+ of \d+ fields carry a source assertion/);
  });

  test("packet stays human-in-the-loop: no submit or send control exists", async ({ page }) => {
    await page.goto("/cases/case-1045/packet");
    await expect(page.getByTestId("packet-page")).toBeVisible();

    await expect(
      page.getByRole("button", { name: /submit|send|file|approve|finalize/i }),
    ).toHaveCount(0);
  });

  test("back link returns to the case detail page", async ({ page }) => {
    await page.goto("/cases/case-1045/packet");
    await page.getByTestId("back-to-case").click();

    await expect(page).toHaveURL(/\/cases\/case-1045$/);
    await expect(page.getByTestId("case-detail")).toBeVisible();
    await expect(page.getByTestId("case-checklist")).toBeVisible();
  });

  test("copilot draft still works alongside the spec matrix", async ({ page }) => {
    await page.goto("/cases/case-1045");
    await expect(page.getByTestId("copilot-panel")).toBeVisible();

    await page.getByTestId("generate-draft-button").click();
    await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("draft-confidence")).toBeVisible();
  });

  test("template library keeps rendering from the preserved TEMPLATES export", async ({
    page,
  }) => {
    await page.goto("/templates");

    await expect(page.getByTestId("templates-page")).toBeVisible();
    await expect(page.getByTestId("template-card-tpl-benefits-redetermination")).toBeVisible();
    await expect(page.getByTestId("template-card-tpl-insurance-appeal")).toBeVisible();
    await expect(page.getByTestId("template-card-tpl-billing-resubmission")).toBeVisible();
    await expect(page.getByTestId("template-card-tpl-immigration-evidence")).toBeVisible();
  });

  test("unknown case has no packet", async ({ page }) => {
    const response = await page.goto("/cases/case-does-not-exist/packet");
    expect(response?.status()).toBe(404);
  });
});
