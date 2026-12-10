import { test, expect } from "@playwright/test";

const TEMPLATE_IDS = [
  "tpl-benefits-redetermination",
  "tpl-insurance-appeal",
  "tpl-billing-resubmission",
  "tpl-immigration-evidence",
];

const VALID_METADATA = {
  fileName: "evidence.jpg",
  mimeType: "image/jpeg",
  widthPx: 600,
  heightPx: 600,
  byteSize: 240000,
  editionDate: "2025-01-01",
  feeCents: 0,
  signaturePages: [1],
};

test.describe("preflight form-spec validator", () => {
  test("API returns deterministic checks for every seeded template", async ({ request }) => {
    for (const templateId of TEMPLATE_IDS) {
      const response = await request.post("/api/preflight", {
        data: { templateId, metadata: VALID_METADATA, fields: {} },
      });

      expect(response.ok(), `${templateId} should validate`).toBeTruthy();
      const body = await response.json();

      expect(body.ok).toBe(true);
      expect(body.templateId).toBe(templateId);
      expect(typeof body.submissionId).toBe("string");
      expect(Array.isArray(body.checks)).toBe(true);
      expect(body.checks.length).toBeGreaterThan(0);
    }
  });

  test("API rejects unknown templates with 404", async ({ request }) => {
    const response = await request.post("/api/preflight", {
      data: {
        templateId: "tpl-does-not-exist",
        metadata: VALID_METADATA,
        fields: {},
      },
    });

    expect(response.status()).toBe(404);
    const body = await response.json();
    expect(body.ok).toBe(false);
    expect(String(body.error)).toContain("Unknown template");
  });

  test("API rejects malformed JSON with 400", async ({ request }) => {
    const response = await request.post("/api/preflight", {
      data: "{ not-json",
      headers: { "content-type": "application/json" },
    });

    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body.ok).toBe(false);
  });

  test("UI runs a preflight and renders advisory checks", async ({ page }) => {
    await page.goto("/preflight");
    await expect(page.getByTestId("preflight-page")).toBeVisible();

    await page.getByTestId("preflight-photo-width").fill("600");
    await page.getByTestId("preflight-photo-height").fill("600");
    await page.getByTestId("preflight-file-bytes").fill("240000");
    await page.getByTestId("preflight-signature-page").fill("1");
    await page.getByTestId("preflight-fee-cents").fill("0");

    const [response] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/api/preflight") && res.request().method() === "POST",
      ),
      page.getByTestId("preflight-submit").click(),
    ]);

    expect(response.ok()).toBeTruthy();
    const payload = await response.json();
    expect(payload.ok).toBe(true);
    expect(Array.isArray(payload.checks)).toBe(true);

    await expect(page.getByTestId("preflight-outcome")).toBeVisible();
    await expect(page.getByTestId("preflight-status")).toContainText(/ready|blocked/i);
    await expect(page.locator('[data-testid^="preflight-check-"]').first()).toBeVisible();
    await expect(page.getByTestId("preflight-error")).toHaveCount(0);
  });
});
