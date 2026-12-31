# Market scan — 2026-12-31


Run by the research + codegen agent. Sources consulted:

| Source | Result |
|---|---|
| YC Requests for Startups | — |
| HN: AI benefits administration | 4 hits |
| HN: insurance claims AI | 5 hits |
| HN: medical billing automation | 5 hits |
| HN: immigration paperwork AI | 3 hits |
| HN: AI copilot for caseworkers | 0 hits |

## Ideas

### 1. Citation Ledger Copilot: every draft sentence traced to a case fact ([KAN-81](https://expert-on-demand.atlassian.net/browse/KAN-81))
- **Hypothesis:** If copilot drafts return per-sentence citations to structured case facts (and explicitly flag uncited sentences as gaps), non-credentialed caseworkers will accept drafts with ≤1 substantive edit at least 60% of the time, versus a baseline where they re-read source documents to verify each paragraph.
- **Evidence:** YC RFS 'The $15-an-Hour Expert' (Brad Flora) names benefits, insurance claims, medical billing and immigration paperwork as the target categories — all document-verification work where an uncited draft is unusable without re-reading the source.; YC RFS 'LLMs That Write Well' (Jared Friedman) argues current models write worse and more 'robotic' than 2024-25 models — draft quality alone will not differentiate; verifiability will.; HN 'Launch HN: WorkDone (YC X25) – AI Audit of Medical Charts' (79 pts) shows chart-audit-by-AI is already funded and crowded; provenance attached at draft time is a different wedge than post-hoc audit.; HN 'BCBS blames AI as nearly $1B in questionable hospital charges appear' (CNBC, 2026-10-01) shows the downstream cost of unverifiable AI-generated clinical/billing text — payers and compliance reviewers now demand line-level support.
- **Customer:** The worker feels the pain: an unlicensed caseworker or billing specialist who currently cannot defend a draft she did not write. The payer is the agency/clinic/BPO operator buying seat licenses — they carry the denial and clawback risk, so they fund the tooling.
- **Next experiment:** Ship it as a preview-only change: change lib/copilot.ts to return { text, citations[], unsupported[] } for 15 seeded cases, seed facts by hand, and give 3 non-credentialed temps a task ('prepare this draft for review'). Instrument CopilotPanel with data-testids for cite-click, edit, and mark-as-gap. Invalidate if citation clicks exceed 2 per paragraph (users still verifying everything) or if acceptance stays under 40%.
- **Architectural requirements:** Moderate, and it breaks one export contract. Case type in src/lib/types.ts gains facts: CaseFact[]; CopilotPanel and the e2e suite must move to the Draft object shape (versioned change — ship behind a flag so app.spec.ts stays green). New schema once persistence replaces the arrays: case_facts(id, case_id, field_key, value, source_doc_id, span_start, span_end, confidence, entered_by) and drafts(id, case_id, model, text, created_at) + draft_citations(draft_id, sentence_idx, fact_id). The extraction of facts from uploaded PDFs is a background/queue concern — out of scope for codegen; seed facts manually against lib/data.ts now. No auth beyond the existing fake session helper. Human-in-the-loop invariant holds: citations make the draft more obviously a proposal, not less.
- **Confidence:** medium

### 2. Rule-Pack Diff: pin each case to a dated payer rule version and show what changed ([KAN-82](https://expert-on-demand.atlassian.net/browse/KAN-82))
- **Hypothesis:** If each case is pinned to an immutable, dated rule-pack version and resubmissions render a 'what changed since the last denial' diff, correction cycles per denied claim drop by at least one round-trip.
- **Evidence:** HN 'Spec-driven AI development for insurance claims rule changes [video]' (2026-11-04) is direct evidence that rule churn — not model quality — is the operational bottleneck for claims teams.; HN 'BCBS blames AI as nearly $1B in questionable hospital charges appear' (CNBC, 2026-10-01) shows payer-side scrutiny tightening, i.e. rules and edit policies are moving targets for the submitting side.; YC RFS '$15-an-Hour Expert' explicitly targets insurance claims and medical billing — domains regulated by payer policy documents that change on effective dates, which is exactly what a non-credentialed worker cannot track from memory.; Caveat, stated plainly: the rule-change signal rests on a single 1-point HN link and one news article. There is no HN evidence of buyers asking for this, so treat demand as unvalidated.
- **Customer:** Pain felt by the appeals/resubmission worker who resubmits against rules she never saw change; paid for by the RCM vendor or billing department manager measured on denial write-offs and days-in-AR.
- **Next experiment:** Hand-build two rule packs (v2026.01, v2026.07) for one payer and one procedure family, pin 10 seeded denied cases to the older pack, and have 3 billers do a correction pass in a preview build. Invalidate if the diff panel is opened on fewer than half of cases or if median correction time does not fall versus a no-diff control arm.
- **Architectural requirements:** Moderate and it changes the template model's meaning. New schema: rule_packs(id, payer, version_label, effective_at, status), rule_clauses(id, pack_id, code, condition_json, citation_url), plus cases.rule_pack_id and drafts.render_pack_id foreign keys. TEMPLATES in src/lib/data.ts must gain a pack binding and a version field, which is a breaking change to the Template type and to /templates rendering — plan a backfill assigning all existing mock cases and templates to a single default pack (v0) so nothing renders unversioned. The diff itself is a pure function in lib/ over two clause sets — no queue, no auth, no external calls, so it is fully codegen-able today against the array adapter. The real blocker is content: authoring and updating rule packs is a human editorial pipeline (possibly scraping payer policy PDFs), which is a queue + ingestion concern to flag, not build.
- **Confidence:** low

### 3. Filing Runner: queued portal submissions with a per-step human approval gate ([KAN-83](https://expert-on-demand.atlassian.net/browse/KAN-83))
- **Hypothesis:** If portal submissions are decomposed into discrete steps that a non-credentialed worker approves one at a time, she can complete a benefits redetermination or immigration form set in half the time of manual entry while producing zero unapproved submissions.
- **Evidence:** HN 'Show HN: Skyvern – Browser automation using LLMs and computer vision' (422 pts — by far the strongest engagement signal in today's set) shows form-and-portal automation over legacy UI is a proven primitive, not speculative.; YC RFS '$15-an-Hour Expert' names immigration paperwork and benefits as credential-bottleneck domains; both are processed through agency portals with no API, so the labor is data re-entry and status chasing.; HN 'The State of NH Is Now Powered by Gemini API' (2025-11-05) hints at government-side LLM adoption but at 5 points is too thin to count as evidence of an integration surface — no agency API should be assumed.; HN 'Show HN: 4-model AI pipeline that handles 952 photo specs across 172 countries' (visapics.org) shows the long tail of jurisdiction-specific form specs is a real product-shaped problem, though at 3 points it is weak corroboration.; Counter-signal to weigh: 'Zirco.ai – AI employee for dental front desk' drew 1 point, suggesting HN under-weights front-office/back-office automation — engagement here may understate or overstate true demand.
- **Customer:** Pain felt by the navigator or paralegal doing repetitive portal data entry and status checks; payer is the legal-aid org, immigration firm, or benefits BPO that bills per case and is capacity-constrained by headcount, not demand.
- **Next experiment:** Do not build the runner. Build only the run manifest + approval UI against seeded runs and put it in front of 5 navigators from one legal-aid partner; measure whether step-level approval is seen as safety (trust) or as friction (they ask for batch approve). Invalidate if 3+ of 5 ask for bulk approval — step-level gating then dies and the product is just a checklist.
- **Architectural requirements:** Substantial; this is the one idea that cannot be honestly built inside the current scaffold. Needed: a job queue plus headless-browser workers (Playwright in a worker process, distinct from the e2e/ suite — do not conflate them), an object store for per-step screenshots, a secrets vault for portal credentials (never in Postgres plaintext, never in the client), and real auth with per-case authorization. Schema sketch: filing_runs(id, case_id, portal_id, status, started_at, finished_at), filing_steps(id, run_id, seq, action, target_selector, payload_json, screenshot_url, status, approved_by, approved_at), audit_events(id, actor_id, entity, entity_id, action, at). Codegen in this repo should produce only the approval queue product surface reading run/step records from lib/data.ts under the same persistence boundary, with a fake session for approved_by; auth, queue, vault, and workers all go in architecture_impact as flagged. The human-in-the-loop invariant is preserved by construction: no step executes without an approval row.
- **Confidence:** medium

## Generated feature code (verification)

### Citation Ledger Copilot: every draft sentence traced to a case fact
- **Feature files:** `src/lib/case-facts.ts`, `src/lib/copilot.ts`
- **Test specs:** `e2e/feature-citation-ledger-copilot.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ❌ 5 failing — see artifacts
- **Architecture impact:** Moderate, and it breaks one export contract. Case type in src/lib/types.ts gains facts: CaseFact[]; CopilotPanel and the e2e suite must move to the Draft object shape (versioned change — ship behind a flag so app.spec.ts stays green). New schema once persistence replaces the arrays: case_facts(id, case_id, field_key, value, source_doc_id, span_start, span_end, confidence, entered_by) and drafts(id, case_id, model, text, created_at) + draft_citations(draft_id, sentence_idx, fact_id). The extraction of facts from uploaded PDFs is a background/queue concern — out of scope for codegen; seed facts manually against lib/data.ts now. No auth beyond the existing fake session helper. Human-in-the-loop invariant holds: citations make the draft more obviously a proposal, not less.

### Rule-Pack Diff: pin each case to a dated payer rule version and show what changed
- **Feature files:** `src/lib/rule-packs.ts`, `src/components/RulePackDiffPanel.tsx`, `src/app/cases/[id]/page.tsx`
- **Test specs:** `e2e/feature-rule-pack-diff.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ❌ 2 failing — see artifacts
- **Architecture impact:** Moderate and it changes the template model's meaning. New schema: rule_packs(id, payer, version_label, effective_at, status), rule_clauses(id, pack_id, code, condition_json, citation_url), plus cases.rule_pack_id and drafts.render_pack_id foreign keys. TEMPLATES in src/lib/data.ts must gain a pack binding and a version field, which is a breaking change to the Template type and to /templates rendering — plan a backfill assigning all existing mock cases and templates to a single default pack (v0) so nothing renders unversioned. The diff itself is a pure function in lib/ over two clause sets — no queue, no auth, no external calls, so it is fully codegen-able today against the array adapter. The real blocker is content: authoring and updating rule packs is a human editorial pipeline (possibly scraping payer policy PDFs), which is a queue + ingestion concern to flag, not build.

### Filing Runner: queued portal submissions with a per-step human approval gate
- **Feature files:** `src/lib/filing-runs.ts`, `src/app/filings/page.tsx`, `src/components/FilingApprovalQueue.tsx`
- **Test specs:** `e2e/feature-filing-runner-approval-queue.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ✅ all generated specs pass
- **Architecture impact:** Substantial; this is the one idea that cannot be honestly built inside the current scaffold. Needed: a job queue plus headless-browser workers (Playwright in a worker process, distinct from the e2e/ suite — do not conflate them), an object store for per-step screenshots, a secrets vault for portal credentials (never in Postgres plaintext, never in the client), and real auth with per-case authorization. Schema sketch: filing_runs(id, case_id, portal_id, status, started_at, finished_at), filing_steps(id, run_id, seq, action, target_selector, payload_json, screenshot_url, status, approved_by, approved_at), audit_events(id, actor_id, entity, entity_id, action, at). Codegen in this repo should produce only the approval queue product surface reading run/step records from lib/data.ts under the same persistence boundary, with a fake session for approved_by; auth, queue, vault, and workers all go in architecture_impact as flagged. The human-in-the-loop invariant is preserved by construction: no step executes without an approval row.

## Convergence

Final full-suite run: **❌ 7 failing**:
- feature-citation-ledger-copilot.spec.ts › Citation Ledger copilot › v2 draft keeps the v1 contract and renders the ledger
- feature-citation-ledger-copilot.spec.ts › Citation Ledger copilot › every sentence is either cited to a fact or flagged as an unsupported gap
- feature-citation-ledger-copilot.spec.ts › Citation Ledger copilot › clicking a citation reveals the source case fact
- feature-citation-ledger-copilot.spec.ts › Citation Ledger copilot › ledger works for a review_recommended case and keeps the confidence tag
- feature-citation-ledger-copilot.spec.ts › Citation Ledger copilot › draft is never auto-submitted: it stays a proposal behind the generate action
- feature-rule-pack-diff.spec.ts › rule-pack diff › toggling the diff reveals clauses added and removed by the newer pack
- feature-rule-pack-diff.spec.ts › rule-pack diff › diff can be collapsed again without losing the pinned version

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
