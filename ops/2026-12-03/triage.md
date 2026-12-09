# E2E triage — 2026-12-03

Deployment: https://agent-experiment-hkussie-6162s-projects.vercel.app


6 failing test(s):

| Test | Severity | Ticket |
|---|---|---|
| app.spec.ts › dashboard loads with brand and stats | blocker | no-jira-creds |
| app.spec.ts › navigation reaches cases and templates | blocker | no-jira-creds |
| app.spec.ts › case grid lists seeded cases and opens a detail page | blocker | no-jira-creds |
| app.spec.ts › copilot generates a draft with confidence tag | major | no-jira-creds |
| app.spec.ts › template library renders all seeded templates | major | no-jira-creds |
| app.spec.ts › unknown case id returns not found | major | no-jira-creds |

## Details

### 1. app.spec.ts › dashboard loads with brand and stats
- **File:** `app.spec.ts`
- **Ticket:** no-jira-creds
- **Error:**
```
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoHaveText[2m([22m[32mexpected[39m[2m)[22m failed

Locator: getByTestId('brand')
Expected: [32m"CasePilot"[39m
Timeout: 5000ms
Error: element(s) not found

Call log:
[2m  - Expect "toHaveText" getByTestId('brand') with timeout 5000ms[22m
[2m  - waiting for getByTestId('brand')[22m


  3 | test("dashboard loads with brand and stats", async ({ page }) => {
  4 |   await page.goto("/");
> 5 |   await expect(page.getByTestId("brand")).toHaveText("CasePilot");
    |                                           ^
  6 |   await expect(page.getByTestId("dashboard")).toBeVisible();
  7 |   await expect(page.getByTestId("stat-active-cases")).toBeVisible();
  8 |   await expect(page.getByTestId("stat-outstanding")).toBeVisible();
    at /Users/hkussie/Desktop/yc_agent_experiment/e2e/app.spec.ts:5:43
```
- **Agent triage:** Root URL is not rendering the dashboard or the brand element lacks data-testid='brand' (common causes: Vercel deployment protection/login redirect, root redirect to /cases, or test ID not added in deployed build).
- **Suggested fix:** Open the deployment root and check final URL/HTML. Disable Vercel deployment protection for test, ensure / renders the dashboard (or update test to goto the correct dashboard path), and add data-testid="brand" to the CasePilot brand element in that page.

### 2. app.spec.ts › navigation reaches cases and templates
- **File:** `app.spec.ts`
- **Ticket:** no-jira-creds
- **Error:**
```
[31mTest timeout of 30000ms exceeded.[39m
```
- **Agent triage:** The Vercel preview deployment is protected (Vercel Authentication/SSO) or middleware redirects unauthenticated requests, so Playwright never reaches the cases/templates UI and times out waiting for navigation/selectors.
- **Suggested fix:** Disable deployment protection for the test URL or pass Vercel Protection Bypass for Automation headers/cookies in Playwright config; also replace broad load/networkidle waits with explicit waitForURL(/cases/) and waitForSelector assertions.

### 3. app.spec.ts › case grid lists seeded cases and opens a detail page
- **File:** `app.spec.ts`
- **Ticket:** no-jira-creds
- **Error:**
```
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoBeVisible[2m([22m[2m)[22m failed

Locator: getByTestId('case-card-case-1042')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
[2m  - Expect "toBeVisible" getByTestId('case-card-case-1042') with timeout 5000ms[22m
[2m  - waiting for getByTestId('case-card-case-1042')[22m


  19 | test("case grid lists seeded cases and opens a detail page", async ({ page }) => {
  20 |   await page.goto("/cases");
> 21 |   await expect(page.getByTestId("case-card-case-1042")).toBeVisible();
     |                                                         ^
  22 |   await page.getByTestId("case-card-case-1042").click();
  23 |   await expect(page.getByTestId("case-detail")).toBeVisible();
  24 |   await expect(page.getByTestId("case-checklist")).toBeVisible();
    at /Users/hkussie/Desktop/yc_agent_experiment/e2e/app.spec.ts:21:57
```
- **Agent triage:** The /cases page isn't rendering any case cards at all (not just 1042): the preview deployment has no seeded data — its DB/env vars (DATABASE_URL or seed step) aren't provisioned, so the list fetch returns empty/error and the page shows empty or loading state. Secondary possibility: the testid changed format (e.g. case-card-1042 without the 'case-' prefix) after a refactor, but an empty grid from missing seed data is more likely given a fresh Vercel deployment.
- **Suggested fix:** 1) Verify the deployed page: open /cases on the preview URL and check for empty-state/error; check build logs for the seed script. 2) Provision the preview env DB and run the seed (add `prisma db seed`/seed API to the build or a post-deploy step; ensure DATABASE_URL is set for Preview scope). 3) Make the test resilient: wait for the grid container, assert card count > 0, and fail with the page's error text if the list is empty. 4) If the DOM shows a different testid, align the component's data-testid to `case-card-${id}`.

### 4. app.spec.ts › copilot generates a draft with confidence tag
- **File:** `app.spec.ts`
- **Ticket:** no-jira-creds
- **Error:**
```
[31mTest timeout of 30000ms exceeded.[39m
```
- **Agent triage:** Copilot draft generation request is hanging or exceeding Playwright's default 30s timeout (LLM latency/cold start, missing env/config, or API route not resolving), so the confidence tag never appears before timeout.
- **Suggested fix:** Reproduce with network/console logs; wait explicitly for the copilot API response, then assert the confidence tag. Increase test/expect timeout to 60–90s, verify deployment env vars and route maxDuration, and mock/stub the LLM in E2E to remove external latency.

### 5. app.spec.ts › template library renders all seeded templates
- **File:** `app.spec.ts`
- **Ticket:** no-jira-creds
- **Error:**
```
Error: [2mexpect([22m[31mlocator[39m[2m).[22mtoBeVisible[2m([22m[2m)[22m failed

Locator: getByTestId('template-card-tpl-benefits-redetermination')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
[2m  - Expect "toBeVisible" getByTestId('template-card-tpl-benefits-redetermination') with timeout 5000ms[22m
[2m  - waiting for getByTestId('template-card-tpl-benefits-redetermination')[22m


  37 | test("template library renders all seeded templates", async ({ page }) => {
  38 |   await page.goto("/templates");
> 39 |   await expect(page.getByTestId("template-card-tpl-benefits-redetermination")).toBeVisible();
     |                                                                                ^
  40 |   await expect(page.getByTestId("template-card-tpl-insurance-appeal")).toBeVisible();
  41 |   await expect(page.getByTestId("template-card-tpl-billing-resubmission")).toBeVisible();
  42 |   await expect(page.getByTestId("template-card-tpl-immigration-evidence")).toBeVisible();
    at /Users/hkussie/Desktop/yc_agent_experiment/e2e/app.spec.ts:39:80
```
- **Agent triage:** The /templates page renders its list from runtime data (DB/API/seed fixture) that isn't populated on the Vercel preview deployment, so it renders the empty/loading state and no template-card-* testids exist. Secondary possibility: testid uses a different id source than the seeded slug 'tpl-benefits-redetermination' (e.g. generated uuid, or testid pattern template-card-${id} vs ${slug}).
- **Suggested fix:** Reproduce against the preview URL: curl the templates data source (/api/templates) and check the page HTML for the empty state. If data is missing, run the seed script against the preview DATABASE_URL (or import the static seeded fixtures as a fallback in the templates page) and redeploy. If data is present, compare the rendered testid to 'template-card-tpl-benefits-redetermination' and align the card's data-testid to the seeded slug. Also add a console/network assertion and await the list container before asserting cards, so failures show whether it's empty-state vs wrong testid.

### 6. app.spec.ts › unknown case id returns not found
- **File:** `app.spec.ts`
- **Ticket:** no-jira-creds
- **Error:**
```
Error: [2mexpect([22m[31mreceived[39m[2m).[22mtoBe[2m([22m[32mexpected[39m[2m) // Object.is equality[22m

Expected: [32m404[39m
Received: [31m200[39m

  45 | test("unknown case id returns not found", async ({ page }) => {
  46 |   const response = await page.goto("/cases/case-does-not-exist");
> 47 |   expect(response?.status()).toBe(404);
     |                              ^
  48 | });
  49 |
    at /Users/hkussie/Desktop/yc_agent_experiment/e2e/app.spec.ts:47:30
```
- **Agent triage:** /cases/[id] renders a client-side shell and never calls notFound() for a missing case, so Next.js streams/returns HTTP 200 (the 'not found' UI, if any, is client-rendered). The test asserts the response status, which only works if the server component resolves the case and calls notFound() before the response is committed.
- **Suggested fix:** In app/cases/[id]/page.tsx (server component), look up the case before rendering and call notFound() when it's absent; make the route dynamic (export const dynamic = 'force-dynamic') so it isn't prerendered to a 200 shell. Move any data fetch out of the client component into the server component, and verify locally with curl -o /dev/null -s -w '%{http_code}' against /cases/case-does-not-exist.

---
*Filed autonomously by the E2E agent. Fix ownership goes to a human reviewer — nothing is merged without review.*
