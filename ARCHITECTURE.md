# ARCHITECTURE.md — CasePilot system context for agents

This document is inlined into every agent system prompt at runtime. Agents must read it
before proposing or generating code. Humans: keep this current as the stack evolves.

## Stack

- **Framework:** Next.js 15 App Router, TypeScript strict, React 19
- **Styling:** Tailwind CSS v4 (via `@tailwindcss/postcss`; no UI library)
- **Rendering:** static/SSG pages via `generateStaticParams`; no server actions yet
- **Tests:** Playwright E2E only (`e2e/*.spec.ts`); no unit test runner yet
- **Deployment:** Vercel (production + ephemeral previews from agent branches)
- **LLM:** Ollama cloud (OpenAI-compatible `/v1/chat/completions`), key from env, never in code

## Directory map

```
src/app/            routes: /, /cases, /cases/[id], /templates
src/components/     StatCard, CopilotPanel (client component)
src/lib/types.ts    Case, Template, CaseStatus — the domain model
src/lib/data.ts     mock persistence layer (CASES, TEMPLATES arrays)
src/lib/copilot.ts  draft generation (deterministic stub, async-shaped)
e2e/                Playwright specs; app.spec.ts is the canonical suite
scripts/agent/      autonomous loop scripts (run in GitHub Actions, not in the app)
```

## Data flow

`lib/data.ts` → server components (`app/**/page.tsx`) → client island (`CopilotPanel`).
The copilot consumes `lib/copilot.ts` only; it must never read `lib/data.ts` directly —
keep the boundary so the stub can be swapped for an API route or server action later.

## Architectural invariants

1. **Human-in-the-loop:** drafts are proposals; nothing is ever auto-submitted anywhere.
2. **Persistence boundary:** all case/template data flows through `src/lib/data.ts`.
   Nothing else declares the seed arrays. Migration path: replace the arrays with a
   database adapter behind the same module (interface stays `CASES`, `TEMPLATES` exports).
   New features that need persistent writes must describe their data model and how it
   slots into `lib/data.ts`, not scatter state into components.
3. **API boundaries:** when a feature needs a backend, use a route handler under
   `src/app/api/**` or a server action; never call external services from client
   components directly.
4. **No new npm dependencies** without an explicit architectural note in the PR.
5. **Testing contract:** every interactive element gets a `data-testid`. New features
   ship with a `e2e/feature-<slug>.spec.ts`. CI runs the full suite against a local
   production build; artifacts (screenshots + video) are attached per feature.

## Decision rules for generated features

- If an idea needs persistence beyond mock data → implement against `lib/data.ts`
  exports now, and state the database schema in `architecture_impact`.
- If an idea needs auth → build the UI behind a fake session helper in `lib/`,
  and flag "auth required" in `architecture_impact` (no real auth providers in scaffold).
- If an idea needs background jobs/queues → out of scope for codegen; file it in
  `architecture_impact` and generate only the product surface.
- Generated code must pass `next build` (tsc strict) — features that cannot be
  verified green go back through the fix loop, max 3 attempts.

## Agent loop contracts

- Research loop: ideas → Jira tickets → **working code + tests** → ephemeral preview
  deployment → PR. PRs are proposals; never merge your own.
- E2E loop: observe production, triage failures, file/comment Jira issues, open
  report PRs. Never mutate production data.
- Outreach loop: prepare prospect pipelines and drafts. Never send anything.
