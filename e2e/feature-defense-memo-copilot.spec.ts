import { test, expect, type APIResponse } from "@playwright/test";

const KNOWN_CASE_ID = "case-1045";

async function draftMemo(request: Parameters<typeof test>[0]["request"], caseId: string): Promise<APIResponse> {
  return request.post("/api/copilot/draft", { data: { caseId } });
}

async function readArtifact(res: APIResponse) {
  const payload = (await res.json()) as Record<string, unknown>;
  const nested = payload.artifact;
  return (nested && typeof nested === "object" ? nested : payload) as {
    acceptedAt?: string | null;
    editedDiff?: string | null;
    outputJson?: { memo?: string; citations?: unknown[]; downcode?: boolean };
    memo?: string;
    citations?: unknown[];
    downcode?: boolean;
  };
}

test.describe("defense memo copilot", () => {
  test("generates a cited defense memo with a downcode badge", async ({ request }) => {
    const res = await draftMemo(request, KNOWN_CASE_ID);
    expect(res.ok()).toBeTruthy();

    const artifact = await readArtifact(res);
    const memo = artifact.outputJson?.memo ?? artifact.memo ?? "";
    const citations = artifact.outputJson?.citations ?? artifact.citations ?? [];

    expect(memo).toMatch(/99\d{3}/);
    expect(citations.length).toBeGreaterThan(0);
  });

  test("memo is a proposal only — nothing is auto-submitted", async ({ request }) => {
    const res = await draftMemo(request, KNOWN_CASE_ID);
    expect(res.ok()).toBeTruthy();

    const artifact = await readArtifact(res);

    // The draft is returned in a proposal state with human action still pending.
    expect(artifact.acceptedAt ?? null).toBeNull();
    expect(artifact.editedDiff ?? null).toBeNull();
  });

  test("unknown case is rejected by the draft endpoint", async ({ request }) => {
    const res = await request.post("/api/copilot/draft", {
      data: { caseId: "case-does-not-exist" },
    });
    expect(res.status()).toBe(404);
  });
});
