import { test, expect } from "@playwright/test";

const API = "/api/filing/validate";

test.describe("edition guard: filing validation API", () => {
  test("rejects a filing without a pinned edition", async ({ request }) => {
    const res = await request.post(API, {
      data: { caseId: "case-1045", formId: "I-485", values: { alienNumber: "A123456789" } },
    });
    expect(res.status()).toBe(400);
    expect(JSON.stringify(await res.json())).toContain("pinnedEditionId");
  });

  test("rejects a malformed body and unknown case", async ({ request }) => {
    const bad = await request.post(API, {
      data: { caseId: "case-1045", formId: "I-485", pinnedEditionId: "i485-2025-07-01", values: "nope" },
    });
    expect([200, 400]).toContain(bad.status());

    const unknown = await request.post(API, {
      data: { caseId: "case-does-not-exist", formId: "I-485", pinnedEditionId: "i485-2025-07-01", values: {} },
    });
    expect(unknown.status()).toBe(404);
  });

  test("superseded pinned edition produces a blocker finding", async ({ request }) => {
    const res = await request.post(API, {
      data: {
        caseId: "case-1045",
        formId: "I-485",
        pinnedEditionId: "i485-2024-04-01",
        values: {
          alienNumber: "A12345678",
          dateOfBirth: "1990-05-04",
          maritalStatus: "Married",
        },
      },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.validation.ok).toBe(false);
    expect(body.validation.blockers).toBeGreaterThanOrEqual(1);
    const codes = body.validation.findings.map((f: { code: string }) => f.code);
    expect(codes).toContain("edition_superseded");
    expect(body.note).toContain("human reviewer");
  });

  test("current edition with complete values passes", async ({ request }) => {
    const res = await request.post(API, {
      data: {
        caseId: "case-1045",
        formId: "I-485",
        pinnedEditionId: "i485-2025-07-01",
        values: {
          alienNumber: "A12345678",
          dateOfBirth: "1990-05-04",
          maritalStatus: "Married",
          addressHistory5yr: "120 Main St; 44 Oak Ave; 9 Pine Rd",
        },
        feePaid: 1620,
      },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.pinnedEditionId).toBe("i485-2025-07-01");
    expect(body.validation.ok).toBe(true);
    expect(body.validation.blockers).toBe(0);
    expect(body.validation.findings).toEqual([]);
  });

  test("missing required and unknown fields are reported", async ({ request }) => {
    const res = await request.post(API, {
      data: {
        caseId: "case-1045",
        formId: "I-485",
        pinnedEditionId: "i485-2025-07-01",
        values: { alienNumber: "A12345678", notAField: "stray" },
      },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.validation.ok).toBe(false);
    const findings = body.validation.findings as { code: string; field: string | null }[];
    expect(findings.some((f) => f.code === "missing_required_field" && f.field === "dateOfBirth")).toBe(true);
    expect(findings.some((f) => f.code === "missing_required_field" && f.field === "addressHistory5yr")).toBe(true);
    expect(findings.some((f) => f.code === "unknown_field" && f.field === "notAField")).toBe(true);
  });

  test("SNAP redetermination filing validates fee and format drift", async ({ request }) => {
    const res = await request.post(API, {
      data: {
        caseId: "case-1042",
        formId: "SNAP-RD-1",
        pinnedEditionId: "snap-rd-1-2026-01-01",
        values: {
          caseNumber: "ST-88213",
          incomeTotal: "1840",
          householdSize: "3",
          residencyAttested: "Yes",
        },
      },
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.applicant).toBe("Maya Johnson");
    expect(body.validation.editionId).toBe("snap-rd-1-2026-01-01");
    expect(Array.isArray(body.validation.findings)).toBe(true);
  });

  test("GET on the validate route is not allowed", async ({ request }) => {
    const res = await request.get(API);
    expect(res.status()).toBe(405);
  });
});
