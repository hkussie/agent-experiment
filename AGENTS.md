# AGENTS.md — operating contract for the autonomous loops

This repo runs partially autonomously. Humans and agents share conventions here.

## Invariants (agents must never violate)

1. **No direct pushes to `main`.** All agent work lands on `agent/*` branches behind a PR.
2. **No merging without review.** Autonomous PRs are proposals only.
3. **No secrets in code or commits.** Credentials come from GitHub Actions secrets/vars only.
4. **Jira tickets from agents are marked `autonomous`** with a report link; they start in Backlog/To Do, never Done/Direct.
5. **The deployed app is treated as production.** E2E loops observe and report; they do not mutate data.

## Research loop (`scripts/agent/research-loop.mjs`)

- Sources: YC RFS + HN (Algolia API). Extend `SEEDS` carefully — each seed is an API call.
- Output contract: up to 3 JSON ideas; each becomes one Jira ticket (deduped by summary similarity) and a section in `research/<date>/report.md`.
- If a source fails, continue with the rest; never fabricate evidence.

## E2E quality loop (`scripts/agent/e2e-agent.mjs`)

- Runs `npx playwright test` against `PLAYWRIGHT_BASE_URL`; parses `playwright-results.json`.
- Groups failures by test; dedupes Jira bugs via JQL search; comments on existing open bugs instead of duplicates.
- Max 10 failures triaged per run (LLM hypothesis + severity + suggested fix).
- Report: `ops/<date>/triage.md` on branch `agent/e2e-<date>`.

## When humans review agent PRs

- Research PRs: accept/reject ideas by moving Jira tickets; merge the report for the record.
- E2E triage PRs: fix the underlying bug referencing the ticket key; the loop comments on re-runs.
- Keep `AGENTS.md` updated when loop contracts change.
