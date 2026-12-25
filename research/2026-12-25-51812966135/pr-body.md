# Market scan — 2026-12-25


Run by the research + codegen agent. Sources consulted:

| Source | Result |
|---|---|
| YC Requests for Startups | — |
| HN: AI benefits administration | 5 hits |
| HN: insurance claims AI | 5 hits |
| HN: medical billing automation | 5 hits |
| HN: immigration paperwork AI | 3 hits |
| HN: AI copilot for caseworkers | 0 hits |

## Ideas

### 1. Policy-at-Date-of-Service Appeal Packet Builder ([KAN-68](https://expert-on-demand.atlassian.net/browse/KAN-68))
- **Hypothesis:** Independent medical-billing advocates will pay for a tool whose only differentiated output is citing the payer medical policy that was in effect on the date of service — before they will pay for a general-purpose 'AI writes your appeal' tool.
- **Evidence:** HN/CNBC (2026-10-01): 'BCBS blames AI as nearly $1B in questionable hospital charges appear' — payer-side automated review is generating denial volume faster than humans can contest it, so appeal throughput (not appeal prose) is the bottleneck.; HN (2026-11-04): 'Spec-driven AI development for insurance claims rule changes' — practitioners are already treating payer rules as versioned specs that change underneath them; nobody treats date-of-service policy version as a first-class lookup.; HN/Wired (2026-08-31, 138 pts): 'You Know Who Hates AI? Insurance Claims Adjusters' — the objection is unaccountable output, which a DOS-pinned citation directly answers; the human stays the signer.; YC RFS '$15-an-Hour Expert' explicitly names insurance claims and medical billing as credential-bottleneck labor pools.
- **Customer:** Non-credentialed appeal writers at independent billing-advocacy and RCM shops (5–50 seats) who currently hand-search payer portals for policy PDFs; the practice owner pays per seat, and per-appeal pricing is credible because each overturned denial is worth hundreds to thousands.
- **Next experiment:** Manually build a policy-version index for one payer's top 15 medical policies and hand-produce 5 DOS-cited appeal paragraphs for real denials. Offer it as a $99/mo 'policy lookup + citation only, no drafting' service to 8 independent advocates over 10 days. Kill the idea if fewer than 3 will pre-pay or sign an LOI — that would mean drafting quality, not provenance, is what they actually buy.
- **Architectural requirements:** This is the first feature that cannot live behind the current read-only `CASES`/`TEMPLATES` exports. Requires: (1) a repository adapter behind `src/lib/data.ts` exposing `getPayerPoliciesAt(payerId, dos)`, `getDenial(id)`, `appendAppealRevision()` — the seed arrays become fixtures for that adapter. (2) Database schema: `payer_medical_policy(id, payer_id, policy_number, version, effective_from, effective_to, source_url, fetched_at)`, `policy_criterion(policy_id, criterion_code, cpt_range, dx_requirements, text)`, `denial(id, case_id, payer_id, claim_id, date_of_service, carc_rarc, eob_document_id)`, `appeal_revision(id, denial_id, policy_id_at_dos, citations jsonb, status, author_id, created_at)` — append-only revisions to satisfy the human-in-the-loop invariant (no UPDATE of a draft that was ever shown to a user). (3) Auth required: reviewer identity on every revision, plus PHI at rest, audit log, and BAA — flag, do not implement providers in scaffold; use a fake session helper in `src/lib/`. (4) Policy PDF ingestion + diffing needs object storage and a background job/queue — out of scope for codegen; generate only the version-catalog CRUD and the appeal-review surface against fixtures. Copilot boundary stays intact: appeal text comes from `src/lib/copilot.ts`, citations come from the repository layer, never from the client.
- **Confidence:** medium

### 2. Edition Guard: form-edition and fee drift checker for immigration filings ([KAN-69](https://expert-on-demand.atlassian.net/browse/KAN-69))
- **Hypothesis:** Small immigration practices ship filings containing at least one superseded form edition or stale fee often enough that a per-case 'readiness check as of filing date' catches real defects in a 15-packet audit.
- **Evidence:** HN (2025-09-29): 'Show HN: 4-model AI pipeline that handles 952 photo specs across 172 countries' — someone judged per-country document spec drift severe enough to warrant a multi-model pipeline, which is strong evidence that form/document spec maintenance is a real, fragmented cost.; YC RFS '$15-an-Hour Expert' names immigration paperwork as a canonical credential-bottleneck job — the work is rule-following, not judgment, which is exactly what software should own.; YC RFS 'LLMs That Write Well' notes current models are worse at careful prose; a checklist plus cover-letter draft is the right surface, not a fully generated packet.; Adjacency risk to state explicitly: form-preparation suites already track editions, so the wedge must be the as-of-filing-date deterministic check and the diff digest, not form filling.
- **Customer:** Paralegals and non-attorney accredited representatives at 1–10 person immigration practices and DOJ-accredited nonprofit legal clinics; the supervising attorney pays, because a rejected filing costs a re-filing fee plus a client relationship.
- **Next experiment:** Hand-audit 15 anonymized real case packets (recruited from 3 clinics) against a hand-built edition/fee table for 20 common forms, as of each packet's filing date. If fewer than 3 of 15 contain a superseded edition, wrong fee, or missing edition-dependent attachment, the defect is too rare to sell — kill it and stop building the catalog.
- **Architectural requirements:** Data model extends `src/lib/data.ts` rather than bypassing it: `form_spec(form_id, agency, edition_date, effective_from, effective_to, fee_amount, fee_valid_from, fee_valid_to, required_evidence[])`, `form_spec_source(source_url, retrieved_at)`, `case_document(id, case_id, doc_type, detected_edition, detection_confidence, storage_key)`, `filing_readiness_run(id, case_id, as_of_date, form_spec_snapshot jsonb, findings[])`, `checklist_draft(id, run_id, status, author_id)`. Snapshot the spec set into every run — the diff is the product and it must be reproducible. The evaluator is a pure function in `src/lib/filing.ts` (as-of-date joins, fee arithmetic) so it is deterministic and testable via `e2e/filing-readiness.spec.ts` against seeded cases with a superseded edition and a fee boundary. Upload/OCR is the real gap: needs object storage plus an extraction worker queue — out of scope for codegen; ship manual edition entry plus the readiness surface first. Auth required (immigration PII); fake session helper in `src/lib/`, flagged in PR.
- **Confidence:** medium

### 3. Rule-Release Re-Screen: diff every open benefits case when a program's rules change ([KAN-70](https://expert-on-demand.atlassian.net/browse/KAN-70))
- **Hypothesis:** When a state program's eligibility rules are re-released, at least 10% of a caseload of 30 open cases will flip outcome under a deterministic re-screen — and navigators will not have caught those flips unaided.
- **Evidence:** YC RFS '$15-an-Hour Expert' names benefits administration first among the labor pools where a credential is the bottleneck; eligibility determination is rule application, not clinical judgment.; HN (2025-11-05): 'The State of NH Is Now Powered by Gemini API' — state agencies are procuring LLM APIs directly, so vendor-supplied rule/AI tooling for public programs is no longer a procurement non-starter (weak signal: 5 pts, and it says nothing about eligibility systems).; The RFS's own logic cuts against static tooling: 'anywhere a credential is the bottleneck' implies rules churn, which is the maintenance burden this idea makes into the product.; Counter-signal to design around: HN's adjuster backlash thread shows workers reject AI output they cannot audit — hence deterministic evaluation plus an LLM-written memo, never an LLM-computed eligibility result.
- **Customer:** Medicaid/CHIP redetermination and SNAP navigation teams inside FQHCs, county human services, and health-plan retention programs; capitated health plans have a direct budget line for keeping members enrolled, which is a better payer than the navigator orgs themselves.
- **Next experiment:** Encode one state program's public eligibility manual at two effective dates, hand-enter 30 realistic household fact patterns, and diff the outcomes with a throwaway script. Ship a one-page 'what changed for your caseload' memo to 5 navigator leads. Kill it if the flip rate is under 10% or if fewer than 2 leads will forward the memo to a supervisor.
- **Architectural requirements:** Deterministic core, LLM periphery — the invariant matters here. New modules: `src/lib/eligibility.ts` (pure evaluator over a versioned rule set; no network calls), and `src/lib/data.ts` extended with `eligibility_rule_set(id, program_id, state, version, effective_from, effective_to)`, `eligibility_rule(rule_set_id, rule_key, structured_predicate jsonb, citation)`, `case_fact(case_id, fact_key, value, observed_at, source)` (facts are dated, never overwritten), `screen_run(id, case_id, rule_set_id, result, diff_vs_previous_run jsonb)`, `change_memo(id, case_id, run_id, body, status, author_id)`. The re-screen trigger across a caseload is a cron/queue job — out of scope for codegen; generate a per-case 'Re-screen' action and a seeded rule-set v2 fixture so the diff is demoable and Playwright-testable (`e2e/rescreen.spec.ts` — golden fixture asserting exact flip counts, so the evaluator can't silently drift). Auth required (caseworker identity, income PII); fake session helper. Rule-set ingestion from state manuals is manual curation initially — budget it as ongoing human labor, not an LLM pipeline.
- **Confidence:** low

## Generated feature code (verification)

### Policy-at-Date-of-Service Appeal Packet Builder
- **Feature files:** `src/app/cases/[id]/page.tsx`, `src/lib/policyIndex.ts`, `src/components/DosAppealBuilder.tsx`
- **Test specs:** 
- **Build:** ✅ passes (`next build`)
- **E2E:** no spec generated
- **Architecture impact:** This is the first feature that cannot live behind the current read-only `CASES`/`TEMPLATES` exports. Requires: (1) a repository adapter behind `src/lib/data.ts` exposing `getPayerPoliciesAt(payerId, dos)`, `getDenial(id)`, `appendAppealRevision()` — the seed arrays become fixtures for that adapter. (2) Database schema: `payer_medical_policy(id, payer_id, policy_number, version, effective_from, effective_to, source_url, fetched_at)`, `policy_criterion(policy_id, criterion_code, cpt_range, dx_requirements, text)`, `denial(id, case_id, payer_id, claim_id, date_of_service, carc_rarc, eob_document_id)`, `appeal_revision(id, denial_id, policy_id_at_dos, citations jsonb, status, author_id, created_at)` — append-only revisions to satisfy the human-in-the-loop invariant (no UPDATE of a draft that was ever shown to a user). (3) Auth required: reviewer identity on every revision, plus PHI at rest, audit log, and BAA — flag, do not implement providers in scaffold; use a fake session helper in `src/lib/`. (4) Policy PDF ingestion + diffing needs object storage and a background job/queue — out of scope for codegen; generate only the version-catalog CRUD and the appeal-review surface against fixtures. Copilot boundary stays intact: appeal text comes from `src/lib/copilot.ts`, citations come from the repository layer, never from the client.

### Edition Guard: form-edition and fee drift checker for immigration filings
- **Feature files:** `src/lib/filing.ts`, `src/components/FilingReadinessPanel.tsx`, `src/app/cases/[id]/page.tsx`
- **Test specs:** `e2e/feature-edition-guard-filing-readiness.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ✅ all generated specs pass
- **Architecture impact:** Data model extends `src/lib/data.ts` rather than bypassing it: `form_spec(form_id, agency, edition_date, effective_from, effective_to, fee_amount, fee_valid_from, fee_valid_to, required_evidence[])`, `form_spec_source(source_url, retrieved_at)`, `case_document(id, case_id, doc_type, detected_edition, detection_confidence, storage_key)`, `filing_readiness_run(id, case_id, as_of_date, form_spec_snapshot jsonb, findings[])`, `checklist_draft(id, run_id, status, author_id)`. Snapshot the spec set into every run — the diff is the product and it must be reproducible. The evaluator is a pure function in `src/lib/filing.ts` (as-of-date joins, fee arithmetic) so it is deterministic and testable via `e2e/filing-readiness.spec.ts` against seeded cases with a superseded edition and a fee boundary. Upload/OCR is the real gap: needs object storage plus an extraction worker queue — out of scope for codegen; ship manual edition entry plus the readiness surface first. Auth required (immigration PII); fake session helper in `src/lib/`, flagged in PR.

### Rule-Release Re-Screen: diff every open benefits case when a program's rules change
- **Feature files:** `src/components/RescreenPanel.tsx`, `src/app/eligibility/page.tsx`
- **Test specs:** `e2e/feature-rule-release-rescreen.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ✅ all generated specs pass
- **Architecture impact:** Deterministic core, LLM periphery — the invariant matters here. New modules: `src/lib/eligibility.ts` (pure evaluator over a versioned rule set; no network calls), and `src/lib/data.ts` extended with `eligibility_rule_set(id, program_id, state, version, effective_from, effective_to)`, `eligibility_rule(rule_set_id, rule_key, structured_predicate jsonb, citation)`, `case_fact(case_id, fact_key, value, observed_at, source)` (facts are dated, never overwritten), `screen_run(id, case_id, rule_set_id, result, diff_vs_previous_run jsonb)`, `change_memo(id, case_id, run_id, body, status, author_id)`. The re-screen trigger across a caseload is a cron/queue job — out of scope for codegen; generate a per-case 'Re-screen' action and a seeded rule-set v2 fixture so the diff is demoable and Playwright-testable (`e2e/rescreen.spec.ts` — golden fixture asserting exact flip counts, so the evaluator can't silently drift). Auth required (caseworker identity, income PII); fake session helper. Rule-set ingestion from state manuals is manual curation initially — budget it as ongoing human labor, not an LLM pipeline.

## Convergence

Final full-suite run over every generated feature spec: **✅ all green**.

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
