# AGENTS.md — operating contract for the autonomous loops

This repo runs partially autonomously. Humans and agents share conventions here.

## Invariants (agents must never violate)

1. **No direct pushes to `main`.** All agent work lands on `agent/*` branches behind a PR.
2. **No merging without review.** Autonomous PRs are proposals only.
3. **No secrets in code or commits.** Credentials come from GitHub Actions secrets/vars only.
4. **Jira tickets from agents are marked `autonomous`** with a report link; they start in Backlog/To Do, never Done/Direct.
5. **The deployed app is treated as production.** E2E loops observe and report; they do not mutate data.

## Shared agent context

- Every agent inlines `ARCHITECTURE.md` into its system prompt. Ideas and code must state backend/architectural impact (data model, API boundaries, persistence, migration path). Ideas that need substantial architectural change (auth, DB, queues) must say so explicitly rather than hand-wave.
- Generated code is path-whitelisted: writes only under `src/` (existing files may be overwritten) and new `e2e/feature-*.spec.ts` files (never `app.spec.ts`). No new npm dependencies.
- `DRY_RUN=1` runs an agent locally without Jira filing or workflow outputs — use it to test loop changes cheaply.

## Research loop (`scripts/agent/research-loop.mjs`)

- Sources: YC RFS + HN (Algolia API). Extend `SEEDS` carefully — each seed is an API call.
- Output contract: up to 3 ideas; each becomes one Jira ticket (deduped by summary similarity), a section in `research/<date>-<runId>/report.md`, **generated feature code + an E2E spec, and a verification manifest**.
- Codegen: per idea, the LLM receives the architecture doc, file tree, and key sources; output goes through a build-fix loop (`next build`, max 3 attempts) and a Playwright run with screenshots + video. The PR body reports build/test status honestly — failures are stated, never hidden.
- Suggestion PRs carry: the report, the code, the specs, workflow artifacts (`feature-e2e-artifacts-*`), and — when `VERCEL_TOKEN` exists — an ephemeral preview deployment of the branch.
- If a source fails, continue with the rest; never fabricate evidence.

## E2E quality loop (`scripts/agent/e2e-agent.mjs`)

- Runs `npx playwright test` against `PLAYWRIGHT_BASE_URL`; parses `playwright-results.json`.
- Groups failures by test; dedupes Jira bugs via JQL search; comments on existing open bugs instead of duplicates.
- Max 10 failures triaged per run (LLM hypothesis + severity + suggested fix).
- Report: `ops/<date>-<runId>/triage.md` on branch `agent/e2e-<date>-<runId>`.
- Playwright config records screenshots and video for every test; artifacts are attached to workflow runs.

## Outreach pipeline loop (`scripts/agent/outreach-agent.mjs`)

- Weekly (Mondays 10:00 UTC) + manual dispatch. Prepares agency trial prospects and draft outreach.
- **Never fabricates contact details** — real orgs only when widely known, otherwise archetypes with public contact channels.
- **Nothing is ever sent by an agent.** Drafts are stored for human review and sending.
- Storage lives separately under `outreach/` (per-run `prospects.json` + `report.md`, cumulative `index.md`); one Jira summary ticket per run labeled `outreach`.

## When humans review agent PRs

- Suggestion PRs (research): review generated code like any contribution — check the verification manifest, run the artifact-backed specs, try the ephemeral preview. Accept/reject ideas by moving Jira tickets; merge the report + code you trust.
- Outreach PRs: review prospect quality and drafts; decide whether anything is actually sent.
- E2E triage PRs: fix the underlying bug referencing the ticket key; the loop comments on re-runs.
- Keep `AGENTS.md` updated when loop contracts change.
