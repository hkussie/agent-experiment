import { test, expect, type Page, type Locator } from "@playwright/test";

const CASE_ID = "case-1042";
const OTHER_CASE_ID = "case-1043";

const sentenceRows = (page: Page): Locator => page.getByTestId(/^draft-sentence-/);
const evidenceChips = (page: Page, row: Locator): Locator =>
  row.getByTestId(/^sentence-evidence-/);
const gateReasons = (page: Page, row: Locator): Locator =>
  row.getByTestId(/^sentence-gate-reason-/);

async function generateGatedDraft(page: Page, caseId: string = CASE_ID) {
  await page.goto(`/cases/${caseId}`);
  await expect(page.getByTestId("evidence-gate-panel")).toBeVisible();
  await page.getByTestId("generate-draft-button").click();
  await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 20000 });
  await expect(sentenceRows(page).first()).toBeVisible({ timeout: 20000 });
}

test("evidence gate panel renders sentence-level provenance for every draft sentence", async ({
  page,
}) => {
  await generateGatedDraft(page);

  const rows = sentenceRows(page);
  const count = await rows.count();
  expect(count).toBeGreaterThan(1);

  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    await expect(row).toBeVisible();
    // Invariant: a sentence is either backed by >=1 evidence chip, or visibly blocked
    // with a human-readable reason. Never silently unsupported.
    const chips = await evidenceChips(page, row).count();
    const reasons = await gateReasons(page, row).count();
    expect(chips + reasons).toBeGreaterThan(0);
    if (chips === 0) {
      await expect(gateReasons(page, row).first()).toBeVisible();
      await expect(gateReasons(page, row).first()).not.toBeEmpty();
    }
  }
});

test("unsupported sentences block approval and the gate summary says so", async ({ page }) => {
  await generateGatedDraft(page);

  const approve = page.getByTestId("approve-draft-button");
  await expect(approve).toBeVisible();

  const rows = sentenceRows(page);
  const count = await rows.count();

  let blocked = 0;
  for (let i = 0; i < count; i++) {
    if ((await evidenceChips(page, rows.nth(i)).count()) === 0) blocked++;
  }

  // The deterministic stub must exercise both gate outcomes against seeded evidence.
  expect(blocked).toBeGreaterThan(0);
  expect(blocked).toBeLessThan(count);

  await expect(page.getByTestId("gate-blocked-banner")).toBeVisible();
  await expect(page.getByTestId("gate-summary")).toContainText(String(blocked));
  await expect(approve).toBeDisabled();

  // Human-in-the-loop invariant: no auto-submit affordance is ever enabled here.
  const submit = page.getByTestId("submit-draft-button");
  if (await submit.count()) {
    await expect(submit).toBeDisabled();
  }
});

test("attaching evidence to each blocked sentence satisfies the gate and enables approve", async ({
  page,
}) => {
  await generateGatedDraft(page);

  const approve = page.getByTestId("approve-draft-button");
  await expect(approve).toBeDisabled();

  const rows = sentenceRows(page);
  const count = await rows.count();

  for (let i = 0; i < count; i++) {
    const row = rows.nth(i);
    if ((await evidenceChips(page, row).count()) > 0) continue;

    await row.getByTestId(/^attach-evidence-/).first().click();
    await expect(evidenceChips(page, row).first()).toBeVisible();
    await expect(gateReasons(page, row)).toHaveCount(0);
  }

  await expect(page.getByTestId("gate-blocked-banner")).toHaveCount(0);
  await expect(approve).toBeEnabled();
});

test("per-sentence review actions are recorded without approving the draft", async ({ page }) => {
  await generateGatedDraft(page);

  const firstRow = sentenceRows(page).first();
  await expect(firstRow).toBeVisible();

  await firstRow.getByTestId(/^accept-sentence-/).first().click();
  await expect(firstRow).toHaveAttribute("data-review-state", "accepted");

  await firstRow.getByTestId(/^reject-sentence-/).first().click();
  await expect(firstRow).toHaveAttribute("data-review-state", "rejected");

  await expect(page.getByTestId("review-actions-log")).toBeVisible();
  await expect(page.getByTestId("review-actions-log")).toContainText("rejected");

  // Reviewing sentences must never flip the draft status on its own.
  await expect(page.getByTestId("draft-status")).not.toHaveText(/approved/i);
});

test("gate state is recomputed per case and matches the seeded evidence for that case", async ({
  page,
}) => {
  await generateGatedDraft(page, OTHER_CASE_ID);

  const rows = sentenceRows(page);
  await expect(rows.first()).toBeVisible();

  const count = await rows.count();
  let supported = 0;
  for (let i = 0; i < count; i++) {
    const chips = await evidenceChips(page, rows.nth(i)).count();
    if (chips > 0) supported++;
    // Evidence ids must belong to this case's seeded evidence set.
    for (let c = 0; c < chips; c++) {
      await expect(evidenceChips(page, rows.nth(i)).nth(c)).toHaveAttribute(
        "data-evidence-id",
        new RegExp(`^${OTHER_CASE_ID}-ev-`),
      );
    }
  }
  expect(supported).toBeGreaterThan(0);
});

test("draft API returns a typed provenance contract and never leaks raw prose", async ({
  request,
}) => {
  const res = await request.post("/api/copilot/draft", { data: { caseId: CASE_ID } });
  expect(res.ok()).toBeTruthy();

  const json = await res.json();
  expect(json.draft).toBeTruthy();
  expect(json.draft.caseId).toBe(CASE_ID);
  expect(json.draft.status).toBe("draft");
  expect(Array.isArray(json.evidence)).toBe(true);
  expect(json.evidence.length).toBeGreaterThanOrEqual(5);
  expect(Array.isArray(json.sentences)).toBe(true);
  expect(json.sentences.length).toBeGreaterThan(1);

  const evidenceIds = new Set<string>(json.evidence.map((e: { id: string }) => e.id));

  for (const s of json.sentences as {
    id: string;
    text: string;
    supported: boolean;
    evidenceIds: string[];
    gateReason: string | null;
  }[]) {
    expect(typeof s.text).toBe("string");
    expect(s.text.length).toBeGreaterThan(0);
    expect(Array.isArray(s.evidenceIds)).toBe(true);
    for (const id of s.evidenceIds) {
      expect(evidenceIds.has(id)).toBe(true);
    }
    expect(s.supported).toBe(s.evidenceIds.length > 0);
    if (!s.supported) expect(s.gateReason).toBeTruthy();
    else expect(s.gateReason).toBeNull();
  }

  const blocked = json.sentences.filter((s: { supported: boolean }) => !s.supported);
  expect(blocked.length).toBeGreaterThan(0);
  expect(blocked.length).toBeLessThan(json.sentences.length);
  expect(json.gate.canApprove).toBe(false);
});

test("draft API rejects an unknown case", async ({ request }) => {
  const res = await request.post("/api/copilot/draft", {
    data: { caseId: "case-does-not-exist" },
  });
  expect(res.status()).toBe(404);
});

test("approve endpoint refuses a draft that still has unsupported sentences", async ({
  request,
}) => {
  const draft = await request.post("/api/copilot/draft", { data: { caseId: CASE_ID } });
  const { draft: record } = await draft.json();

  const res = await request.post("/api/copilot/approve", {
    data: { draftId: record.id },
  });
  expect(res.status()).toBe(422);
  const body = await res.json();
  expect(body.error).toBeTruthy();
});
