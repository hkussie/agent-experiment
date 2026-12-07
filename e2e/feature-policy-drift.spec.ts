import { test, expect } from "@playwright/test";

const INGEST = "/api/policies/ingest";

const draftBody = {
  payerId: "bcbs-nc",
  docTitle: "Professional reimbursement policy v2026.3",
  effectiveDate: "2027-01-01",
  supersedesId: "pv-bcbs-2026-2",
  text: [
    "# BCBS-NC professional reimbursement policy v2026.3",
    "97110 | therapeutic exercise | covered, 6 visits per year",
    "99213 | office visit established | $88.00",
  ].join("\n"),
};

test.describe("policy drift radar", () => {
  test("radar page renders tracked versions from the read DTO", async ({ page }) => {
    await page.goto("/policies");
    await expect(page.getByTestId("policies-page")).toBeVisible();
    await expect(page.getByTestId("policies-title")).toHaveText("Policy Drift Radar");
    await expect(page.getByTestId("ingest-form")).toBeVisible();
    await expect(page.getByTestId("ingest-payer")).toBeVisible();
    await expect(page.getByTestId("ingest-title")).toBeVisible();
    // client fetch of /api/policies/ingest resolves into the composed feed
    await expect(page.getByTestId("policy-version-count")).toContainText(
      "2 payer document version(s)",
    );
  });

  test("ingest form accepts a payer bulletin draft", async ({ page }) => {
    await page.goto("/policies");
    await page.getByTestId("ingest-payer").fill("bcbs-nc");
    await page.getByTestId("ingest-title").fill(draftBody.docTitle);
    await expect(page.getByTestId("ingest-payer")).toHaveValue("bcbs-nc");
    await expect(page.getByTestId("ingest-title")).toHaveValue(draftBody.docTitle);
  });

  test("GET returns seeded versions, diffs and derived impacts", async ({ request }) => {
    const res = await request.get(INGEST);
    expect(res.ok()).toBe(true);
    const body = await res.json();

    expect(body.persisted).toBe(true);
    expect(body.versions).toHaveLength(2);
    expect(body.versions[0].id).toBe("pv-bcbs-2026-1");
    expect(body.versions[1].id).toBe("pv-bcbs-2026-2");
    expect(body.versions[1].supersedesId).toBe("pv-bcbs-2026-1");
    expect(Array.isArray(body.diffs)).toBe(true);
    expect(Array.isArray(body.impacts)).toBe(true);
    expect(body.notice).toContain("proposal");
  });

  test("POST diffs a new bulletin into a proposal without persisting", async ({ request }) => {
    const res = await request.post(INGEST, { data: draftBody });
    expect(res.status()).toBe(200);
    const body = await res.json();

    expect(body.persisted).toBe(false);
    expect(body.message).toContain("Proposal only");
    expect(body.proposedVersionId).toBe("pending-review");
    expect(body.diffs.length).toBeGreaterThan(0);

    const first = body.diffs[0];
    expect(first.id).toMatch(/^proposed-/);
    expect(first.fromVersionId).toBe("pv-bcbs-2026-2");
    expect(first.toVersionId).toBe("pending-review");
    expect(typeof first.field).toBe("string");
    expect(["added", "removed", "modified"]).toContain(first.changeType);
    expect(Array.isArray(body.impacts)).toBe(true);
  });

  test("POST rejects an incomplete bulletin", async ({ request }) => {
    const res = await request.post(INGEST, {
      data: { payerId: "bcbs-nc", docTitle: "v2026.3", effectiveDate: "2027-01-01" },
    });
    expect(res.status()).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("supersedesId");
  });

  test("POST rejects a document over the synchronous size cap", async ({ request }) => {
    const res = await request.post(INGEST, {
      data: { ...draftBody, text: "9".repeat(200_001) },
    });
    expect(res.status()).toBe(413);
    const body = await res.json();
    expect(body.code).toBe("document_too_large");
  });

  test("POST rejects an unknown baseline version", async ({ request }) => {
    const res = await request.post(INGEST, {
      data: { ...draftBody, supersedesId: "pv-does-not-exist" },
    });
    expect(res.status()).toBe(404);
  });

  test("POST rejects a baseline that belongs to another payer", async ({ request }) => {
    const res = await request.post(INGEST, {
      data: { ...draftBody, payerId: "aetna" },
    });
    expect(res.status()).toBe(409);
  });
});
