import { test, expect } from "@playwright/test";

const SEEDED_CASE = "case-1042";
const SEEDED_CASES = ["case-1042", "case-1043", "case-1044", "case-1045"];

test.describe("submission preflight page", () => {
  test("renders preflight for a seeded case", async ({ page }) => {
    await page.goto(`/cases/${SEEDED_CASE}/preflight`);

    await expect(page.getByTestId("preflight-page")).toBeVisible();
    await expect(page.getByTestId("preflight-heading")).toHaveText(/submission preflight/i);
    await expect(page.getByTestId("preflight-case-title")).toContainText("Maya Johnson");
  });

  test("runs the spec engine for every seeded case", async ({ page }) => {
    for (const caseId of SEEDED_CASES) {
      await page.goto(`/cases/${caseId}/preflight`);
      await expect(page.getByTestId("preflight-page")).toBeVisible();
      await expect(page.getByTestId("preflight-heading")).toBeVisible();
    }
  });

  test("surfaces findings once the request-time run completes", async ({ page }) => {
    await page.goto(`/cases/${SEEDED_CASE}/preflight`);
    await expect(page.getByTestId("preflight-page")).toBeVisible();

    // Findings are computed per request and rendered as severity-tagged rows.
    await expect(page.getByTestId("preflight-page")).toContainText(
      /fatal|warning|info|pass|no (?:issues|findings)|all clear/i,
      { timeout: 15000 },
    );
  });

  test("back link returns to the case detail page", async ({ page }) => {
    await page.goto(`/cases/${SEEDED_CASE}/preflight`);
    await page.getByTestId("preflight-back-to-case").click();

    await expect(page).toHaveURL(new RegExp(`/cases/${SEEDED_CASE}/?$`));
    await expect(page.getByTestId("case-detail")).toBeVisible();
  });

  test("unknown case id renders the not-found state", async ({ page }) => {
    await page.goto("/cases/case-does-not-exist/preflight");

    await expect(page.getByTestId("preflight-not-found")).toBeVisible();
    await expect(page.getByTestId("preflight-page")).toHaveCount(0);

    await page.getByTestId("preflight-back-to-cases").click();
    await expect(page.getByTestId("cases-page")).toBeVisible();
  });
});

test.describe("GET /api/preflight", () => {
  test("exposes the versioned spec registry without caching", async ({ request }) => {
    const response = await request.get("/api/preflight");
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");

    const body = await response.json();
    expect(typeof body.specCount).toBe("number");
    expect(body.specCount).toBeGreaterThan(0);
    expect(Array.isArray(body.specs)).toBe(true);
    expect(body.specs.length).toBe(body.specCount);

    for (const spec of body.specs) {
      expect(typeof spec.spec_id).toBe("string");
      expect(spec.spec_id.length).toBeGreaterThan(0);
    }

    expect(Array.isArray(body.caseIds)).toBe(true);
    for (const caseId of SEEDED_CASES) {
      expect(body.caseIds).toContain(caseId);
    }
  });
});

test.describe("POST /api/preflight", () => {
  test("returns findings plus a severity summary for a seeded case", async ({ request }) => {
    const response = await request.post("/api/preflight", { data: { caseId: SEEDED_CASE } });
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");

    const body = await response.json();
    expect(body.caseId).toBe(SEEDED_CASE);
    expect(typeof body.runAt).toBe("string");
    expect(Array.isArray(body.findings)).toBe(true);

    for (const finding of body.findings) {
      expect(typeof finding.spec_id).toBe("string");
      expect(finding.spec_id.length).toBeGreaterThan(0);
      expect(["fatal", "warning", "info"]).toContain(finding.severity);
      expect(typeof finding.message).toBe("string");
      expect(typeof finding.target_path).toBe("string");
      expect(typeof finding.source_url).toBe("string");
    }

    const summary = body.summary;
    expect(summary).toBeTruthy();
    expect(summary.fatal + summary.warning + summary.info).toBe(body.findings.length);
  });

  test("is read-only: repeated runs return stable findings and never mutate state", async ({
    request,
  }) => {
    const first = await request.post("/api/preflight", { data: { caseId: SEEDED_CASE } });
    const second = await request.post("/api/preflight", { data: { caseId: SEEDED_CASE } });
    expect(first.status()).toBe(200);
    expect(second.status()).toBe(200);

    const a = await first.json();
    const b = await second.json();

    expect(a.findings.length).toBe(b.findings.length);
    expect(a.summary).toEqual(b.summary);
    expect(a.findings.map((f: { spec_id: string }) => f.spec_id)).toEqual(
      b.findings.map((f: { spec_id: string }) => f.spec_id),
    );
  });

  test("validates a missing caseId", async ({ request }) => {
    const response = await request.post("/api/preflight", { data: {} });
    expect(response.status()).toBe(400);
    const body = await response.json();
    expect(body.error).toBe("caseId_required");
  });

  test("rejects a blank caseId", async ({ request }) => {
    const response = await request.post("/api/preflight", { data: { caseId: "   " } });
    expect(response.status()).toBe(400);
    expect((await response.json()).error).toBe("caseId_required");
  });

  test("returns 404 for an unknown case id", async ({ request }) => {
    const response = await request.post("/api/preflight", {
      data: { caseId: "case-does-not-exist" },
    });
    expect(response.status()).toBe(404);
    const body = await response.json();
    expect(body.error).toBe("case_not_found");
    expect(body.caseId).toBe("case-does-not-exist");
  });

  test("returns 400 for malformed JSON", async ({ request }) => {
    const response = await request.post("/api/preflight", {
      headers: { "content-type": "application/json" },
      data: "{not json",
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).error).toBe("invalid_json");
  });
});
