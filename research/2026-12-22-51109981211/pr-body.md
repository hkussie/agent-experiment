# Market scan — 2026-12-22


Run by the research + codegen agent. Sources consulted:

| Source | Result |
|---|---|
| YC Requests for Startups | — |
| HN: AI benefits administration | 3 hits |
| HN: insurance claims AI | 5 hits |
| HN: medical billing automation | 3 hits |
| HN: immigration paperwork AI | 3 hits |
| HN: AI copilot for caseworkers | 0 hits |

## Ideas

### 1. AppealForge: Denial-to-Appeal Workbench ([KAN-59](https://expert-on-demand.atlassian.net/browse/KAN-59))
- **Hypothesis:** A citation-backed denial-to-appeal workbench lets a non-credentialed biller produce first-pass appeals that certified coders rate send-ready at least 60% of the time, versus under 30% for unaided drafts.
- **Evidence:** YC Requests for Startups, The $15-an-Hour Expert: explicitly names medical billing and insurance claims as credential-bottleneck domains where AI-backed non-specialists can do expert work.; HN: BCBS blames AI as nearly $1B in questionable hospital charges appear (CNBC, 2026-10-01): claim and billing integrity is a live, high-dollar pain.; HN: Show HN: We built an AI-powered pathology billing system for EHR platforms (CureMD): billing automation is already being productized, validating buyer willingness.; YC Requests for Startups, LLMs That Write Well: current models write worse than 2024-2025 models, so citation fidelity and drafting quality are real bottlenecks, not solved defaults.; HN: Skyvern (422 pts) shows LLM browser automation is technically feasible for payer portals, but auto-submission conflicts with CasePilot's human-in-the-loop invariant.
- **Customer:** Non-credentialed billers at independent medical billing companies and small physician groups feel the pain; the billing company owner or practice manager pays per seat or per appeal.
- **Next experiment:** Recruit 2 billing managers and take 20 de-identified denials. Have billers draft 10 unaided and 10 with a prompt-plus-policy-lookup prototype, then blind-review all 20 with 3 certified coders. Measure send-ready rate, citation accuracy, and time per appeal. If the aided drafts are not rated send-ready at least 2x more often, invalidate.
- **Architectural requirements:** Prototype can run on lib/data.ts seed arrays behind the existing CASES/TEMPLATES exports; production needs Postgres tables Denial(id, caseId, payerId, carcCode, rarcCode, deniedAmount, status), PayerPolicy(payerId, policyVersion, clauseText, effectiveDate), AppealDraft(denialId, body, citationsJson, status), Citation(draftId, policyClauseId, span), and ReviewEvent. Add route handlers POST /api/denials/[id]/draft and GET /api/denials/[id]; never call the LLM from a client component. Add an adapter in lib/data.ts so components do not read seed arrays directly. Auth required for PHI; background queue required for PDF/EOB extraction and policy ingestion, but codegen should ship only the product surface. Prototype accepts pasted denial text to avoid new npm dependencies; adding a PDF parser requires an explicit architectural note.
- **Confidence:** medium

### 2. Adjuster's Citation Ledger ([KAN-60](https://expert-on-demand.atlassian.net/browse/KAN-60))
- **Hypothesis:** If an adjuster receives a pre-decision ledger that cites policy clauses for every paid or denied line item and flags missing documents, independent adjusters will use it on more than 50% of complex claim files and cut rework by at least 20%.
- **Evidence:** HN: You Know Who Hates AI? Insurance Claims Adjusters (Wired, 138 pts): adjusters are resistant to AI, so the product must be positioned as an evidence ledger for the adjuster, not an autopilot.; HN: BCBS blames AI as nearly $1B in questionable hospital charges appear (CNBC): carriers and TPAs need auditable line-item support, not just faster decisions.; HN: US cyber insurance claims hit record after surge in AI-powered attacks (FT): claims volume and complexity are rising.; HN: Spec-driven AI development for insurance claims rule changes [video]: claims rules and policy language change frequently, creating versioning and citation-maintenance pain.; HN: Launch HN: Coverage Cat (YC S22), umbrella insurance via your personal agent (54 pts): agentic insurance UX is fundable, but consumer-facing agents do not solve adjuster file rework.
- **Customer:** Independent adjusters and TPAs feel the pain; TPA operations leads and carrier claims managers pay per claim file or per seat. Adjusters themselves are users, not necessarily budget holders.
- **Next experiment:** Interview 10 independent adjusters and shadow 5 closed complex claim files. Manually build a policy-citation ledger for those 5 files and ask adjusters whether it would have changed a decision or saved time. If fewer than 5 of 10 say they would use it on their next file, invalidate.
- **Architectural requirements:** Prototype against lib/data.ts arrays; production needs tables ClaimFile(id, carrierId, status, assignedAdjusterId), ClaimDocument(claimId, type, extractedTextRef), LineItem(claimId, code, amount, status), PolicyClause(policyId, version, clauseText, effectiveDate), Finding(claimId, lineItemId, type, severity, citationSpan), and AdjusterDecision(claimId, findingId, action, rationale). Add route handler GET /api/claims/[id]/ledger and POST /api/claims/[id]/findings/[findingId]/review. Auth required because claim files are confidential; queue required for document extraction and policy-version diffing. Integration with claim systems is out of scope for codegen; export CSV/JSON first. Migration path: keep CASES/TEMPLATES exports as adapter functions and add new tables behind lib/data.ts. No auto-denial or auto-payment; every finding requires an AdjusterDecision row.
- **Confidence:** low

### 3. PacketPreflight: Immigration Filing Validator ([KAN-61](https://expert-on-demand.atlassian.net/browse/KAN-61))
- **Hypothesis:** A deterministic cross-form validator for family-based immigration packets catches at least 70% of rejection-triggering defects that non-attorney preparers miss, without generating legal advice.
- **Evidence:** YC Requests for Startups, The $15-an-Hour Expert: explicitly names immigration paperwork as a domain where credentials are the bottleneck.; HN: Show HN: 4-model AI pipeline that handles 952 photo specs across 172 countries (visapics.org, 3 pts): photo-spec compliance is a concrete, country-specific rules problem; the low point count makes this weak but specific evidence.; HN: The State of NH Is Now 'Powered by Gemini' API (5 pts): government agencies are adopting AI, but this does not directly validate immigration prep pain.; CasePilot's human-in-the-loop invariant fits a validator better than a form-filler: the product can flag issues and cite rules while the accredited representative makes the filing decision.
- **Customer:** DOJ-accredited representatives at nonprofit immigration legal services and small document-prep firms feel the pain; the legal services director or firm owner pays per matter or per seat. Non-attorney accredited representatives are the users.
- **Next experiment:** Collect 20 redacted or publicly available rejected/NOID family-based packets. Encode 10 deterministic checks: A-number consistency, signature and date presence, I-864 income-threshold arithmetic, fee calculation, photo specs, and form-version mismatch. Run the checks and compare against a manual checklist. If catch rate is below 70% or false-positive rate exceeds 20%, invalidate.
- **Architectural requirements:** Prototype can use lib/data.ts arrays; production needs tables Matter(id, type, status, assignedRepId), Applicant(matterId, alienNumber, biographicJson), FormTemplate(formId, editionDate, fieldsJson), FormInstance(matterId, formTemplateId, valuesJson, status), DocumentAsset(matterId, kind, storageRef, metadataJson), ValidationRule(ruleId, formId, version, logicJson, citation), and ValidationIssue(matterId, ruleId, severity, fieldPath, message). Add route handler POST /api/matters/[id]/validate. Core validation should be rules-as-code, not LLM-generated, so results are testable and auditable. Auth required; file storage required for packet assets; queue required for virus scanning and OCR later. No new npm dependencies for the prototype; JSON rules run in-process. Migration path: add a Matter adapter in lib/data.ts and keep components reading via exported functions, not arrays.
- **Confidence:** low

## Generated feature code (verification)

### AppealForge: Denial-to-Appeal Workbench
- **Feature files:** `src/components/AppealWorkbench.tsx`, `src/app/denials/[id]/page.tsx`
- **Test specs:** `e2e/feature-appeal-workbench.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ✅ all generated specs pass
- **Architecture impact:** Prototype can run on lib/data.ts seed arrays behind the existing CASES/TEMPLATES exports; production needs Postgres tables Denial(id, caseId, payerId, carcCode, rarcCode, deniedAmount, status), PayerPolicy(payerId, policyVersion, clauseText, effectiveDate), AppealDraft(denialId, body, citationsJson, status), Citation(draftId, policyClauseId, span), and ReviewEvent. Add route handlers POST /api/denials/[id]/draft and GET /api/denials/[id]; never call the LLM from a client component. Add an adapter in lib/data.ts so components do not read seed arrays directly. Auth required for PHI; background queue required for PDF/EOB extraction and policy ingestion, but codegen should ship only the product surface. Prototype accepts pasted denial text to avoid new npm dependencies; adding a PDF parser requires an explicit architectural note.

### Adjuster's Citation Ledger
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

### PacketPreflight: Immigration Filing Validator
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

## Convergence

Final full-suite run over every generated feature spec: **✅ all green**.

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
