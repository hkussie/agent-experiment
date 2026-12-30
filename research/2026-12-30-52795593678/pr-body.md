# Market scan — 2026-12-30


Run by the research + codegen agent. Sources consulted:

| Source | Result |
|---|---|
| YC Requests for Startups | — |
| HN: AI benefits administration | 5 hits |
| HN: insurance claims AI | 5 hits |
| HN: medical billing automation | 3 hits |
| HN: immigration paperwork AI | 3 hits |
| HN: AI copilot for caseworkers | 0 hits |

## Ideas

### 1. Rulepack Radar — per-case exposure diff when a payer or agency rule changes ([KAN-78](https://expert-on-demand.atlassian.net/browse/KAN-78))
- **Hypothesis:** If every open case shows which versioned rule it depends on and a diff when that rule changes, caseworkers will edit at-risk cases before submission, cutting rule-driven denials on those cases by at least 20%.
- **Evidence:** YC W27 RFS 'The $15-an-Hour Expert' explicitly names insurance claims, medical billing, benefits, and immigration paperwork as domains where a non-credentialed worker plus AI substitutes for a credential — the worker's dominant failure mode is not reasoning, it is applying a rule version that silently went stale.; HN item 'Spec-driven AI development for insurance claims rule changes' (2026-11-04) shows at least one team already treating claims rules as versioned specs rather than PDFs; validation that rule volatility is recognized as an engineering problem.; HN/CNBC 'BCBS blames AI as nearly $1B in questionable hospital charges appear' (2026-10-01) — payer-side automated edit volume is producing denials at a rate humans cannot track by reading bulletins; a human holding the current rule text with a citation is the countermeasure.; Counter-signal to weigh: that CNBC item drew 2 points on HN, and no source here shows a buyer paying for rule diffing rather than for appeal volume. Rule-diff value is inferred from the RFS, not observed.
- **Customer:** Pain is felt daily by the non-credentialed caseworker or biller; the payer is the RCM/claims ops manager at a billing shop, the compliance lead at a benefits TPA, or the owner of a small immigration practice — they pay per seat because unrecoverable timely-filing denials are a direct revenue line.
- **Next experiment:** Hand-build rulepacks for one state Medicaid program and one commercial payer covering 10 rules with effective dates, then audit 20 already-denied cases from one shop: for how many was the governing rule version identifiable and would a pre-submission flag have fired? Roughly 3 days of spreadsheet work plus a static list page; if the number is under ~25%, the diff surface is not the bottleneck.
- **Architectural requirements:** New entities in src/lib/types.ts with seed data in lib/data.ts: Rulepack{id, jurisdiction, payerId, sourceUrl}, RuleRevision{id, rulepackId, version, effectiveFrom, effectiveTo, body, citation}, CaseRuleLink{caseId, ruleId, ruleVersionAtSubmission}. Evaluation must be a pure deterministic function in src/lib/rules.ts so Playwright can assert exact output; the copilot may only explain a diff, never compute exposure. Substantial change: mock arrays cannot answer 'which version applied on the submission date', so the real migration is a Postgres table of append-only rule revisions with valid_from/valid_to plus a current-rule view. Ingesting payer bulletins is a background job — out of scope for codegen, flag it. Auth required to scope rulepacks per org and to gate who may publish a revision (use a fake session helper in lib/ for now). API: GET /api/rulepacks and GET /api/cases/[id]/exposure for reads; publishing is a role-checked server action under src/app/api/**, never a client call.
- **Confidence:** medium

### 2. Readiness Gate — deterministic pre-submission checks with an expiration clock ([KAN-79](https://expert-on-demand.atlassian.net/browse/KAN-79))
- **Hypothesis:** If each case shows a pass/fail checklist that cites each requirement's source and expiry date, caseworkers will catch missing or expired artifacts before submission, reducing resubmission cycles by at least 30% across a 20-case pilot.
- **Evidence:** Show HN 'Visapics' (2025-09-29) built a 4-model AI pipeline for 952 photo specs across 172 countries — direct evidence that per-jurisdiction requirements are numerous, literal, and mechanically checkable, and that teams reach for ML where a spec table plus a validator would be cheaper and auditable.; The BCBS/CNBC questionable-charges story (2026-10-01) shows the volume side of automated review; the defensible human counter-workflow is completeness and currency verification with citations, not another generative layer.; HN/FT 'US cyber insurance claims hit record after surge in AI-powered attacks' (2026-12-19) implies rising claim volume per adjuster, making per-claim human review time the binding constraint that a checklist compresses.; Counter-signal: none of the sources shows caseworkers buying checklists, and a copilot that merely says what is missing may be perceived as free; the Visapics item is a single low-point Show HN.
- **Customer:** The caseworker assembling the packet feels it every submission; the payer is the practice owner, the RCM manager, or the immigration attorney who eats the cost of a missed deadline or an expired form edition, since timely-filing denials are usually unrecoverable.
- **Next experiment:** Write a 12-item checklist by hand (form edition currency, signature, jurisdiction formatting, ID/NPI match, filing-window countdown) and score 15 redacted real submissions from one paralegal or one billing shop against it. Measure how many would have failed, and how many failures were knowable from the checklist alone. Two weeks, zero code beyond the checklist.
- **Architectural requirements:** Data model in src/lib/types.ts: Requirement{id, jurisdiction, agencyOrPayer, formEdition, validFrom, validTo, sourceUrl, appliesWhen}, RequirementCheck{caseId, requirementId, requirementVersion, status: pass|fail|unknown, evidenceRef, checkedAt}. Validators live as pure functions under src/lib/checks/ returning cited requirement text, kept deterministic so E2E assertions are stable; the copilot explains failures but must never emit pass/fail. Substantial change: checks are timestamped writes and cannot live in mock arrays — needs a real database, and requirement expiry wants a scheduled job (cron/queue out of scope now: compute expiry at render from validTo until then). Attaching artifacts requires blob storage with server-only access — significant. Auth required because packets are client-confidential: row-level scoping per org behind a fake session helper first. API: POST /api/cases/[id]/checks as a server action; artifact download through a route handler, never a direct client fetch.
- **Confidence:** low

### 3. Register Guard — document-type rubric plus revision memory so AI drafts sound like the expert who signs them ([KAN-80](https://expert-on-demand.atlassian.net/browse/KAN-80))
- **Hypothesis:** If drafts are scored against a per-document-type rubric (required citations, register, banned AI tells) and the worker's own edit history, edit time per draft drops at least 25% and adjudicator pushback falls.
- **Evidence:** YC RFS 'LLMs That Write Well' (Jared Friedman) states current models write worse than 2024-25 models and 'sound more robotic' — in credential-gated casework the draft is the deliverable, so robotic register is a credibility cost paid to adjudicators, clients, and opposing counsel.; YC RFS 'The $15-an-Hour Expert' frames the human as the judgment layer over the model; a drafting tool that erases the worker's voice and citations undermines the exact value proposition the thesis rests on.; Show HN 'Evidex' (RAG over PubMed/OpenAlex and SOAP notes, 36 pts) shows demand for citation-grounded professional text; the unaddressed half is register and format compliance, which is what reviewers actually reject.; Counter-signal: 'sounds robotic' is anecdotal and unmeasurable as stated, so the testable claim must be edit minutes and pushback rate, not prose quality; none of the sources quantifies either.
- **Customer:** The caseworker or paralegal drafting appeals and letters feels the rework; the supervising attorney, the billing shop owner, or the benefits team lead pays, because rejected submissions and rewrite cycles are pure cost and the rubric is auditable.
- **Next experiment:** Take 10 real past drafts, regenerate each with the existing CopilotPanel stub, and time 3 caseworkers editing them with and without a one-page rubric. If median edit time does not drop, keep only citation enforcement and drop the register scoring. Runs inside the current app in under two weeks.
- **Architectural requirements:** Extend src/lib/copilot.ts from one stub to two async-shaped functions, draft() and critique(draft, documentKind), preserving the boundary so CopilotPanel still imports only lib/copilot and never lib/data. New types: DocumentKind{id, requiredSections, requiredCitations, registerRules}, Draft{id, caseId, kindId, body, model, promptVersion, createdAt}, DraftRevision{draftId, seq, body, editedBy, editDistance, acceptedAt} — the revision table is the real asset, an eval set of what experts change. Substantial change: drafts and revisions need database persistence (slot as new lib/data.ts exports now, Postgres later) and critique must run in a route handler under src/app/api/** or a server action because the Ollama key stays server-side. Auth required to attribute revisions to a worker and to scope client-confidential text per org; use a fake session helper in the scaffold. No new npm dependency: put an LCS diff in src/lib/diff.ts. Human-in-the-loop invariant holds: critique is advisory, nothing is submitted anywhere.
- **Confidence:** medium

## Generated feature code (verification)

### Rulepack Radar — per-case exposure diff when a payer or agency rule changes
- **Feature files:** `src/components/RulepackRadar.tsx`, `src/app/cases/[id]/page.tsx`
- **Test specs:** `e2e/feature-rulepack-radar.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ❌ 6 failing — see artifacts
- **Architecture impact:** New entities in src/lib/types.ts with seed data in lib/data.ts: Rulepack{id, jurisdiction, payerId, sourceUrl}, RuleRevision{id, rulepackId, version, effectiveFrom, effectiveTo, body, citation}, CaseRuleLink{caseId, ruleId, ruleVersionAtSubmission}. Evaluation must be a pure deterministic function in src/lib/rules.ts so Playwright can assert exact output; the copilot may only explain a diff, never compute exposure. Substantial change: mock arrays cannot answer 'which version applied on the submission date', so the real migration is a Postgres table of append-only rule revisions with valid_from/valid_to plus a current-rule view. Ingesting payer bulletins is a background job — out of scope for codegen, flag it. Auth required to scope rulepacks per org and to gate who may publish a revision (use a fake session helper in lib/ for now). API: GET /api/rulepacks and GET /api/cases/[id]/exposure for reads; publishing is a role-checked server action under src/app/api/**, never a client call.

### Readiness Gate — deterministic pre-submission checks with an expiration clock
- **Feature files:** `src/lib/readiness.ts`, `src/components/ReadinessGate.tsx`, `src/app/cases/[id]/page.tsx`
- **Test specs:** `e2e/feature-readiness-gate.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ✅ all generated specs pass
- **Architecture impact:** Data model in src/lib/types.ts: Requirement{id, jurisdiction, agencyOrPayer, formEdition, validFrom, validTo, sourceUrl, appliesWhen}, RequirementCheck{caseId, requirementId, requirementVersion, status: pass|fail|unknown, evidenceRef, checkedAt}. Validators live as pure functions under src/lib/checks/ returning cited requirement text, kept deterministic so E2E assertions are stable; the copilot explains failures but must never emit pass/fail. Substantial change: checks are timestamped writes and cannot live in mock arrays — needs a real database, and requirement expiry wants a scheduled job (cron/queue out of scope now: compute expiry at render from validTo until then). Attaching artifacts requires blob storage with server-only access — significant. Auth required because packets are client-confidential: row-level scoping per org behind a fake session helper first. API: POST /api/cases/[id]/checks as a server action; artifact download through a route handler, never a direct client fetch.

### Register Guard — document-type rubric plus revision memory so AI drafts sound like the expert who signs them
- **Feature files:** `src/lib/diff.ts`
- **Test specs:** `e2e/feature-register-guard.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ❌ 5 failing — see artifacts
- **Architecture impact:** Extend src/lib/copilot.ts from one stub to two async-shaped functions, draft() and critique(draft, documentKind), preserving the boundary so CopilotPanel still imports only lib/copilot and never lib/data. New types: DocumentKind{id, requiredSections, requiredCitations, registerRules}, Draft{id, caseId, kindId, body, model, promptVersion, createdAt}, DraftRevision{draftId, seq, body, editedBy, editDistance, acceptedAt} — the revision table is the real asset, an eval set of what experts change. Substantial change: drafts and revisions need database persistence (slot as new lib/data.ts exports now, Postgres later) and critique must run in a route handler under src/app/api/** or a server action because the Ollama key stays server-side. Auth required to attribute revisions to a worker and to scope client-confidential text per org; use a fake session helper in the scaffold. No new npm dependency: put an LCS diff in src/lib/diff.ts. Human-in-the-loop invariant holds: critique is advisory, nothing is submitted anywhere.

## Convergence

Final full-suite run: **❌ 11 failing**:
- feature-register-guard.spec.ts › Register Guard — rubric critique + revision memory › panel surfaces the document-type rubric for the case
- feature-register-guard.spec.ts › Register Guard — rubric critique + revision memory › critique is advisory and never offers a submit path
- feature-register-guard.spec.ts › Register Guard — rubric critique + revision memory › generates a draft then scores it against the rubric
- feature-register-guard.spec.ts › Register Guard — rubric critique + revision memory › editing the draft measures edit distance and saves a revision
- feature-register-guard.spec.ts › Register Guard — rubric critique + revision memory › revision memory accumulates sequentially on the case
- feature-rulepack-radar.spec.ts › Rulepack Radar › renders on the case detail page and is scoped to the case
- feature-rulepack-radar.spec.ts › Rulepack Radar › attention summary reports a numeric count within the rule total
- feature-rulepack-radar.spec.ts › Rulepack Radar › filter toggles between all rules and needs-attention views
- feature-rulepack-radar.spec.ts › Rulepack Radar › radar is reachable by navigating a seeded case from the list
- feature-rulepack-radar.spec.ts › Rulepack Radar › each seeded case renders its own radar alongside the existing checklist
- feature-rulepack-radar.spec.ts › Rulepack Radar › copilot draft generation still works with the radar present

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
