# E2E triage — 2026-12-03

Deployment: https://agent-experiment-hkussie-6162s-projects.vercel.app

Workflow run: https://github.com/hkussie/agent-experiment/actions/runs/47060316363

6 failing test(s):

| Test | Severity | Ticket |
|---|---|---|
| app.spec.ts › dashboard loads with brand and stats | blocker | [KAN-4](https://expert-on-demand.atlassian.net/browse/KAN-4) |
| app.spec.ts › navigation reaches cases and templates | blocker | [KAN-5](https://expert-on-demand.atlassian.net/browse/KAN-5) |
| app.spec.ts › case grid lists seeded cases and opens a detail page | major | [KAN-6](https://expert-on-demand.atlassian.net/browse/KAN-6) |
| app.spec.ts › copilot generates a draft with confidence tag | blocker | [KAN-7](https://expert-on-demand.atlassian.net/browse/KAN-7) |
| app.spec.ts › template library renders all seeded templates | major | [KAN-8](https://expert-on-demand.atlassian.net/browse/KAN-8) |
| app.spec.ts › unknown case id returns not found | major | [KAN-9](https://expert-on-demand.atlassian.net/browse/KAN-9) |

## Details

### 1. app.spec.ts › dashboard loads with brand and stats
- **File:** `app.spec.ts`
- **Ticket:** https://expert-on-demand.atlassian.net/browse/KAN-4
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
    at /home/runner/work/agent-experiment/agent-experiment/e2e/app.spec.ts:5:43
```
- **Agent triage:** `getByTestId('brand')` never appears on `/` — the page either redirected (auth/middleware or root redirect to /cases/login) or the deployed build renders an error/blank shell, so no element with data-testid="brand" exists in the DOM.
- **Suggested fix:** Run the test with `--trace on` / capture `page.url()` and `page.content()` right after `goto('/')` to see the actual landing page. If redirected, bypass auth for previews (seed a test session cookie or exclude / from middleware) and point the spec at the real dashboard route. If it renders but testid is missing, add `data-testid="brand"` to the dashboard header component. Confirm the deployment URL serves the expected build (curl the page).

### 2. app.spec.ts › navigation reaches cases and templates
- **File:** `app.spec.ts`
- **Ticket:** https://expert-on-demand.atlassian.net/browse/KAN-5
- **Error:**
```
[31mTest timeout of 30000ms exceeded.[39m
```
- **Agent triage:** Navigation hangs because the Vercel preview URL is behind deployment protection (SSO/password gate) or the case-list page blocks on a slow/unresolved server-side data fetch, so the new route never reaches a stable load state within 30s.
- **Suggested fix:** First check: curl -I the deployment URL for a 401/302 to vercel.com/sso — if so, disable Vercel Authentication for preview or pass a bypass token/cookie in Playwright (extraHTTPHeaders x-vercel-protection-bypass). Otherwise add a generous waitForURL/page.waitForLoadState('networkidle') with a longer expect timeout, mock/stub the case API in tests, and increase test timeout to 60s to distinguish infra latency from a hang.

### 3. app.spec.ts › case grid lists seeded cases and opens a detail page
- **File:** `app.spec.ts`
- **Ticket:** https://expert-on-demand.atlassian.net/browse/KAN-6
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
    at /home/runner/work/agent-experiment/agent-experiment/e2e/app.spec.ts:21:57
```
- **Agent triage:** {"root_cause_hypothesis":"The deployed /cases page is not rendering seeded case case-1042, most likely because the preview/Vercel database was not seeded with that fixture (or /cases is auth-redirected/stuck loading), so the test id never appears.","severity":"major","suggested_fix":"Run an idempotent seed against the deployed target env before E2E (upsert case id 'case-1042'), verify /cases is accessible without auth or add stored
- **Suggested fix:** 

### 4. app.spec.ts › copilot generates a draft with confidence tag
- **File:** `app.spec.ts`
- **Ticket:** https://expert-on-demand.atlassian.net/browse/KAN-7
- **Error:**
```
[31mTest timeout of 30000ms exceeded.[39m
```
- **Agent triage:** The test is waiting up to 30s for the copilot draft response/confidence tag, but the deployed copilot API call never resolves—likely missing/misconfigured LLM API env vars on the Vercel preview, an unhandled route error, or no test stub for the slow external call.
- **Suggested fix:** In app.spec.ts, intercept the copilot draft POST route and return a deterministic mocked draft with a confidence tag; assert the tag appears. Separately verify the preview deployment has the required LLM API key/env vars and that /api/copilot returns a fast error instead of hanging.

### 5. app.spec.ts › template library renders all seeded templates
- **File:** `app.spec.ts`
- **Ticket:** https://expert-on-demand.atlassian.net/browse/KAN-8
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
    at /home/runner/work/agent-experiment/agent-experiment/e2e/app.spec.ts:39:80
```
- **Agent triage:** The /templates page renders no template cards in the preview deployment: either the client-side fetch to the templates API fails/hangs (env vars or DB not seeded on the Vercel preview) so an empty/loading state persists past 5s, or the rendered testid does not match 'template-card-tpl-benefits-redetermination' (naming/prefix mismatch). Since the very first assertion fails after full 5s auto-wait, it is a data/render issue rather than a timing race.
- **Suggested fix:** Open https://agent-experiment-hkussie-6162s-projects.vercel.app/templates and inspect network/DOM. 1) Confirm the templates API returns the 4 seeded rows in preview (seed the preview DB in the deploy/CI step; set required env vars in Vercel preview). 2) Verify the card testid is `template-card-${template.id}` and that the seed ids match tpl-benefits-redetermination etc. 3) Render cards server-side or await the list container (`await expect(page.getByTestId('template-list')).toBeVisible()`) before asserting cards, and add explicit empty/error-state UI so failures are diagnosable.

### 6. app.spec.ts › unknown case id returns not found
- **File:** `app.spec.ts`
- **Ticket:** https://expert-on-demand.atlassian.net/browse/KAN-9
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
    at /home/runner/work/agent-experiment/agent-experiment/e2e/app.spec.ts:47:30
```
- **Agent triage:** {"root_cause_hypothesis":"The /cases/[id] route renders an empty/'not found' UI without throwing notFound() from a server component, or notFound() is thrown after the RSC shell has already flushed (loading.tsx/Suspense streaming), so Next.js has committed a 200 status before the 404 can be set. Also possible: the route is statically optimized/ISR-cached and serves a 200 for unknown params.","severity":"major","suggested_fix":"In the server component at app/cases/[id]/page.tsx, look up the case b
- **Suggested fix:** 

---
*Filed autonomously by the E2E agent. Fix ownership goes to a human reviewer — nothing is merged without review.*
