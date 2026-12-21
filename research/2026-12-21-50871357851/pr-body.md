# Market scan — 2026-12-21


Run by the research + codegen agent. Sources consulted:

| Source | Result |
|---|---|
| YC Requests for Startups | — |
| HN: AI benefits administration | 2 hits |
| HN: insurance claims AI | 5 hits |
| HN: medical billing automation | 3 hits |
| HN: immigration paperwork AI | 3 hits |
| HN: AI copilot for caseworkers | 0 hits |

## Ideas

### 1. Rule-Pack Packets: versioned payer policy bundles that generate citation-bound appeal drafts ([KAN-55](https://expert-on-demand.atlassian.net/browse/KAN-55))
- **Hypothesis:** If appeal drafts are generated from a version-pinned payer policy pack (each required element tied to an exact citation of the payer's medical/clinical policy), a non-credentialed biller will ship the packet with under 10 minutes of edits and overturn more denials than a free-text AI letter.
- **Evidence:** YC RFS 'The $15-an-Hour Expert' (Brad Flora) names medical billing and insurance claims explicitly as credential-bottleneck work for AI-backed non-credentialed workers.; HN: 'BCBS blames AI as nearly $1B in questionable hospital charges appear' (CNBC, 2026-10-01) — denial/charge scrutiny volume is rising, so per-denial rebuttal work scales faster than credentialed staff.; HN: 'Spec-driven AI development for insurance claims rule changes' [video] (2026-11-04) — practitioners already frame payer rule churn as a spec/versioning problem, not a prompt problem.; Counter-signal to weigh: 'You Know Who Hates AI? Insurance Claims Adjusters' (Wired, 138 pts) suggests payer-side readers discount machine-written rebuttals hard — hence the citations must be checkable, not rhetorical.; YC RFS 'LLMs That Write Well' (Jared Friedman) notes current models read more robotic than 2024/25 models — draft fluency is not the moat; traceable structure is.
- **Customer:** The biller/RCM specialist at a 2–20 provider practice or a small billing shop (they pay per seat, ~$50–200/mo); the economic buyer is the practice manager or billing-shop owner who eats the write-off when an appeal lapses.
- **Next experiment:** Concierge test with one billing shop: take 12 already-denied claims, hand-build rule packs for their top 2 payers, generate packets, and measure (a) minutes of biller edit time and (b) whether the biller would send it unassisted. Invalidate if median edit time >10 min or if billers say they'd rather write it themselves.
- **Architectural requirements:** Substantial persistence + a new domain type, but stages cleanly. Now: extend src/lib/types.ts with RulePack { id, payerId, planType, version, effectiveFrom, effectiveTo, sourceUrl, checks: RuleCheck[] } and RuleCheck { id, prompt, requiredEvidenceKind, citationQuote, citationAnchor }; add an exported RULE_PACKS array to src/lib/data.ts alongside CASES/TEMPLATES (same-interface migration rule); extend Case with rulePackVersionId and documentIds. lib/copilot.ts must consume only (case, rulePack) and return a draft whose every assertion carries a checkId, so the UI can render unresolved citations as blocking. Add src/app/api/appeal/route.ts (route handler) for LLM drafting + a server-side citation-resolution validator that rejects drafts citing a checkId not present in the pinned pack version. Migration path: the arrays become Postgres tables rule_pack / rule_check / appeal_review, with appeal_review row-locking the rule_pack_version_id so historical packets stay reproducible after a payer updates policy — that immutability requirement is the real architectural cost and should be designed now, not retrofitted. Auth: none for the scaffold, but per-practice payer lists imply multi-tenancy later — flag 'auth required' if we add saved payer configs. No new npm deps; ship e2e/appeal-rulepack.spec.ts covering the blocked-citation path.
- **Confidence:** undefined

### 2. Second Read: a supervisor copilot that grades drafts so one expert can oversee eight non-credentialed caseworkers ([KAN-56](https://expert-on-demand.atlassian.net/browse/KAN-56))
- **Hypothesis:** The binding constraint on the $15-an-hour expert model is supervision, not drafting — firms will pay for a rubric-driven second-read that lets one credentialed supervisor review 8 non-credentialed workers' drafts instead of 3.
- **Evidence:** YC RFS 'The $15-an-Hour Expert': the model requires 'smart people without credentials, back them with AI' — the unstated corollary is that someone credentialed still signs off, and that ratio sets unit economics.; HN: 'You Know Who Hates AI? Insurance Claims Adjusters' (Wired, 138 pts, 2026-08-31) — the resentment is specifically about opaque machine judgment replacing professional discretion, which argues for a review tool that shows its rubric and defers, not an auto-decider.; HN: 'US cyber insurance claims hit record after surge in AI-powered attacks' (FT, 2026-12-19) — claim volume and complexity growth outpaces hiring of experienced adjusters.; Counter-signal: HN searches for 'AI copilot for caseworkers' and 'AI benefits administration' returned only 1–21 pt irrelevant threads, so there is no organic demand signal here yet — this is a thesis-derived bet, not an observed pull.
- **Customer:** The ops lead / supervising adjuster or senior case manager at an independent adjusting firm, TPA, or benefits-navigation shop that is already hiring non-credentialed staff; the buyer pays because their review queue is the throughput ceiling and their name is on the file.
- **Next experiment:** Shadow one supervisor for two days and log every edit they make to a junior's draft, bucketed into a rubric. Then hand them 15 pre-graded drafts (10 with deliberately planted errors from the rubric, 5 clean) and measure catch rate and time saved. Invalidate if catch rate <80% or if supervisors say the rubric misses the judgment calls they actually make.
- **Architectural requirements:** Needs auth and an append-only audit log — the first feature in this repo that does. Now: lib/types.ts gains Rubric { id, version, criteria: RubricCriterion[] }, ReviewRun { id, caseId, draftId, rubricVersion, workerId, supervisorId, findings: Finding[], outcome }, Finding { criterionId, severity, guidelineRef, excerpt, suggestedFix, disposition: 'accepted'|'rejected'|'unreviewed' }; extend Case with assignedWorkerId and reviewRunIds; export RUBRICS from src/lib/data.ts and add a fake session helper in src/lib/session.ts (per ARCHITECTURE decision rules — no real provider). CopilotPanel stays a client island that posts a draftId to a new src/app/api/review/route.ts; the route returns findings and persists dispositions. Migration path: Postgres tables rubric, review_run, finding with findings append-only (no UPDATE — disposition supersedes via new row) because the accepted/rejected dispositions are the only proprietary training signal in the product; losing them would be irreversible. Re-grading all historical cases when a rubric version changes needs a background queue — flag 'queues required', out of codegen scope, ship only single-draft review now. Real auth (roles: worker vs supervisor) is required before any pilot with real case files; flag it explicitly rather than faking tenancy.
- **Confidence:** undefined

### 3. Edition Guard: pin every immigration/benefits filing to a form edition and flag drift before submission ([KAN-57](https://expert-on-demand.atlassian.net/browse/KAN-57))
- **Hypothesis:** A meaningful share of rejected immigration and benefits filings are caused by superseded form editions, wrong fees, or changed field requirements — and a pin-and-diff checker will catch them before filing more cheaply than a credentialed preparer review.
- **Evidence:** YC RFS 'The $15-an-Hour Expert' lists immigration paperwork and benefits as target domains where credentials are the bottleneck.; HN: 'Show HN: 4-model AI pipeline that handles 952 photo specs across 172 countries' (3 pts, 2025-09-29) — the only immigration-paperwork signal in this scan is about per-jurisdiction format compliance, and it is very low-engagement; treat format-spec drift as plausible but unproven demand.; Counter-signal: HN queries for immigration paperwork and benefits administration surfaced no substantial threads (1–3 pt Show HNs and off-topic Ask HNs), so there is weak organic evidence of willingness to pay.; Indirect support: 'spec-driven AI development for insurance claims rule changes' (2026-11-04) shows the same pattern — the durable artifact is a versioned rule spec, not a prompt.
- **Customer:** Paralegals and accredited representatives at small immigration firms, plus nonprofit benefits navigators and DOC/EOIR-accredited staff; payer is the firm owner or the nonprofit's program director, who absorbs re-filing fees and lost slots from rejections.
- **Next experiment:** Collect 20 recently rejected or RFE'd filings from one small firm or nonprofit and manually diff them against the current edition/fee schedule. Invalidate if fewer than 4 of 20 failures trace to edition, fee, or field-spec drift — in that case the pain is narrative quality, not compliance, and this idea dies cheaply.
- **Architectural requirements:** Read-mostly at first, which keeps it inside the scaffold. Now: lib/types.ts gains FormEdition { formId, editionDate, effectiveFrom, supersededOn, feeAmount, sourceUrl, fields: FieldSpec[] } and FieldSpec { key, label, required, format, notes }; extend Case with filing { formId, pinnedEditionId, values, lastValidatedAt } and add DRIFT_ALERTS derived at read time in src/lib/data.ts (do not store derived alerts — recompute from edition dates so a seed edit doesn't desync). Validation lives in src/lib/validation.ts as a pure function (testable, no LLM call needed) and is invoked from a new src/app/api/filing/validate/route.ts; CopilotPanel renders findings and the human resolves each one. Migration: Postgres form_edition and case_filing tables with a UNIQUE(form_id, edition_date); cases must store pinnedEditionId, never resolve 'current edition' at render time, or already-filed packets become un-reproducible. The hard part is keeping the edition registry fresh — that requires a scheduled crawl/diff of agency form pages, i.e. a cron job plus a human-approval queue for edition changes; flag as out-of-scope infrastructure and ship the seeded-registry UI only. No auth needed for the single-firm surface, but multi-firm use needs it before real client PII is entered.
- **Confidence:** undefined

## Generated feature code (verification)

### Rule-Pack Packets: versioned payer policy bundles that generate citation-bound appeal drafts
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

### Second Read: a supervisor copilot that grades drafts so one expert can oversee eight non-credentialed caseworkers
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

### Edition Guard: pin every immigration/benefits filing to a form edition and flag drift before submission
- **Feature files:** `src/lib/formEditions.ts`, `src/lib/validation.ts`, `src/app/api/filing/validate/route.ts`
- **Test specs:** `e2e/feature-edition-guard.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ✅ all generated specs pass
- **Architecture impact:** Read-mostly at first, which keeps it inside the scaffold. Now: lib/types.ts gains FormEdition { formId, editionDate, effectiveFrom, supersededOn, feeAmount, sourceUrl, fields: FieldSpec[] } and FieldSpec { key, label, required, format, notes }; extend Case with filing { formId, pinnedEditionId, values, lastValidatedAt } and add DRIFT_ALERTS derived at read time in src/lib/data.ts (do not store derived alerts — recompute from edition dates so a seed edit doesn't desync). Validation lives in src/lib/validation.ts as a pure function (testable, no LLM call needed) and is invoked from a new src/app/api/filing/validate/route.ts; CopilotPanel renders findings and the human resolves each one. Migration: Postgres form_edition and case_filing tables with a UNIQUE(form_id, edition_date); cases must store pinnedEditionId, never resolve 'current edition' at render time, or already-filed packets become un-reproducible. The hard part is keeping the edition registry fresh — that requires a scheduled crawl/diff of agency form pages, i.e. a cron job plus a human-approval queue for edition changes; flag as out-of-scope infrastructure and ship the seeded-registry UI only. No auth needed for the single-firm surface, but multi-firm use needs it before real client PII is entered.

## Convergence

Final full-suite run over every generated feature spec: **✅ all green**.

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
