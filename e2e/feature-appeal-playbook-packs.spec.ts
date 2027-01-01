import { test, expect } from "@playwright/test";

/**
 * Feature: Denial-to-Appeal Playbook (versioned payer rule packs)
 *
 * Case `case-1043` (Ramirez, insurance) is assigned to payer `bcbs-il` with
 * denial code `MED-NEC-72`, whose playbook packs carry required-evidence slots,
 * citation slots and a packet checklist. The panel is server-rendered into the
 * case detail page and fed by props — it never reads the seed arrays itself.
 */

const ASSIGNED_CASE_ID = "case-1043";

test.describe("appeal playbook packs", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/cases/${ASSIGNED_CASE_ID}`);
    await expect(page.getByTestId("case-detail")).toBeVisible();
  });

  test("case detail renders the versioned pack for the case's payer and denial code", async ({
    page,
  }) => {
    const panel = page.getByTestId("playbook-panel");
    await expect(panel).toBeVisible();

    await expect(page.getByTestId("playbook-header")).toHaveText(/appeal playbook/i);
    await expect(page.getByTestId("playbook-payer")).toHaveText(
      /Blue Cross Blue Shield of Illinois/i,
    );
    await expect(panel.getByText("MED-NEC-72").first()).toBeVisible();

    // Versioned pack: the panel must state whether the matched pack is in force
    // relative to the request date (rows are never mutated in place).
    await expect(page.getByTestId("playbook-status")).toHaveText(
      /in force|not yet in force|effective date unverified/i,
    );
    await expect(panel.getByText(/no pack matched/i)).toHaveCount(0);
  });

  test("pack exposes required-evidence slots, citation slots and the packet checklist", async ({
    page,
  }) => {
    const panel = page.getByTestId("playbook-panel");
    await expect(panel).toBeVisible();

    // Required evidence (present in the pack's evidence list).
    await expect(panel.getByText("Denial letter", { exact: true }).first()).toBeVisible();
    await expect(
      panel.getByText("Treating provider notes", { exact: true }).first(),
    ).toBeVisible();

    // Citation slot label from the pack.
    await expect(panel.getByText(/Policy 7\.2 exclusion text/).first()).toBeVisible();

    // Packet checklist step.
    await expect(panel.getByText("Attach denial letter", { exact: true }).first()).toBeVisible();
  });

  test("playbook stays rendered alongside the copilot human-in-the-loop draft", async ({
    page,
  }) => {
    await expect(page.getByTestId("copilot-panel")).toBeVisible();
    await expect(page.getByTestId("playbook-panel")).toBeVisible();

    await page.getByTestId("generate-draft-button").click();
    await expect(page.getByTestId("draft-output")).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("draft-headline")).toContainText("draft");
    await expect(page.getByTestId("draft-body")).toContainText("Diego Ramirez");

    // The pack is still the grounding context; nothing is auto-submitted.
    await expect(page.getByTestId("playbook-panel")).toBeVisible();
    await expect(page.getByTestId("playbook-payer")).toHaveText(/Blue Cross/i);
  });

  test("reaching the case from the queue still resolves the matched pack", async ({ page }) => {
    await page.goto("/cases");
    await expect(page.getByTestId("cases-page")).toBeVisible();

    await page.getByTestId("case-card-case-1043").click();
    await expect(page.getByTestId("case-detail")).toBeVisible();

    const panel = page.getByTestId("playbook-panel");
    await expect(panel).toBeVisible();
    await expect(page.getByTestId("playbook-payer")).toHaveText(
      /Blue Cross Blue Shield of Illinois/i,
    );
    await expect(panel.getByText("MED-NEC-72").first()).toBeVisible();
  });
});
