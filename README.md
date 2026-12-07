# CasePilot — The $15-an-Hour Expert

AI-backed casework: hire non-credentialed workers, back them with automation, and let them do expert work in benefits, insurance claims, medical billing, and immigration paperwork. Inspired by YC's Winter 2027 "The $15-an-Hour Expert" RFS.

This repo is also an **experiment in autonomous product development**: agents drive research, ideation, and quality loops with humans closing the loop on priority and review.

## The product (MVP scaffold)

- `/` Dashboard — active caseload and throughput stats
- `/cases` + `/cases/[id]` — case files with checklists and an analyst-facing copilot that drafts documents from case data
- `/templates` — reusable document templates per category

Copilot drafts are template-driven placeholders today; swapping in LLM-backed generation is a deliberate later step.

## The autonomy loops

| Loop | Trigger | What it does | Output |
|---|---|---|---|
| [Research & Ideation](.github/workflows/research-loop.yml) | cron `0 9 * * 1-5` + manual | Gathers YC RFS + HN signals → scored ideas → Jira tickets → **generates working feature code + E2E specs (build-fix loop, max 3 attempts)** → runs Playwright with screenshots + video | Branch PR with code, tests, artifacts + ephemeral Vercel preview + Jira tickets |
| [E2E Quality](.github/workflows/e2e-agent.yml) | cron `0 6 * * *` + manual | Runs Playwright against the deployed app, triages failures, dedupes and files Jira bugs | Branch `agent/e2e-<date>` PR + Jira bug tickets |
| [Outreach Pipeline](.github/workflows/outreach-loop.yml) | cron `0 10 * * 1` (Mondays) + manual | Builds agency trial-prospect pipelines with draft outreach (archetypes + public channels only — no fabricated contacts, nothing auto-sent) | Branch PR + `outreach/` data + Jira summary ticket |
| [CI](.github/workflows/ci.yml) | PRs/pushes to main | Build + Playwright E2E against a local production server | Green/red check |

All agents inline [`ARCHITECTURE.md`](ARCHITECTURE.md) into their system prompts — every idea and every generated file must state its backend/architectural impact (data model, API boundaries, migration path). Generated code is path-whitelisted to `src/` and `e2e/` with no new dependencies.

Every autonomous artifact (tickets, PRs) is marked for **human triage** — the loops propose; people dispose.

## Required configuration

GitHub repo → Settings → Secrets and variables → Actions:

| Key | Type | Purpose |
|---|---|---|
| `LLM_API_KEY` | secret | Ollama API key (ollama.com → Settings → API keys) |
| `LLM_BASE_URL` | variable | optional; default `https://ollama.com` (OpenAI-compatible) |
| `LLM_MODEL` | variable | optional; default `gpt-oss:120b` |
| `ATLASSIAN_SITE` | secret | e.g. `myteam.atlassian.net` |
| `ATLASSIAN_EMAIL` | secret | Atlassian account email |
| `ATLASSIAN_API_TOKEN` | secret | id.atlassian.com → API tokens |
| `PLAYWRIGHT_BASE_URL` | secret | deployed app URL (e.g. Vercel) |
| `VERCEL_TOKEN` | secret | scoped Vercel token for ephemeral preview deploys of suggestion branches (create in Vercel → Settings → Tokens) |
| `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` | variable | CLI deploy targets for preview deployments |
| `ATLASSIAN_PROJECT` | variable | Jira project KEY, e.g. `CP` |
| `ATLASSIAN_ISSUE_TYPE` | variable | default `Story` (research) |

Until secrets are set, workflows log a warning and no-op instead of failing (cron stays enabled).

Repo settings the loops require (Settings → Actions → General):
- **Workflow permissions**: `read and write` + **"Allow GitHub Actions to create and approve pull requests"** — otherwise agent PRs are rejected by the API.

## Local development

```sh
npm install
npm run dev        # http://localhost:3000
npx playwright install chromium   # one-time, for local E2E
npm run test:e2e   # runs webServer automatically
```

Deployed URL is injected into E2E runs via `PLAYWRIGHT_BASE_URL`.

## Roadmap for the agent experiment

- [x] Deploy to Vercel, wire `PLAYWRIGHT_BASE_URL`
- [x] Research PRs carry generated code + tests (build-verified) with screenshots/video artifacts
- [x] Architectural awareness via ARCHITECTURE.md inlined into agent prompts
- [x] Outreach pipeline agent with separate storage
- [ ] Vercel GitHub integration for auto-previews on every PR (dashboard step)
- [ ] LLM-backed copilot drafts with citation grounding
- [ ] Auto-fix PRs from E2E failures (agent proposes patches for production bugs)
