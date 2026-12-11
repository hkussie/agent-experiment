# Market scan — 2026-12-11


Run by the research + codegen agent. Sources consulted:

| Source | Result |
|---|---|
| YC Requests for Startups | — |
| HN: AI benefits administration | 2 hits |
| HN: insurance claims AI | 5 hits |
| HN: medical billing automation | 5 hits |
| HN: immigration paperwork AI | 3 hits |
| HN: AI copilot for caseworkers | 0 hits |

## Ideas

### 1. Rule Drift Watch — versioned payer/agency rule specs that re-open affected cases ([KAN-34](https://expert-on-demand.atlassian.net/browse/KAN-34))
- **Hypothesis:** If every open case is pinned to a specific version of a machine-readable rule spec and the system auto-flags cases whose spec has been superseded, non-credentialed caseworkers will catch at least one material filing defect per 20 cases that a draft-only copilot would have missed.
- **Evidence:** HN: 'Spec-driven AI development for insurance claims rule changes' (2026-11-04) — practitioners are explicitly reaching for spec-driven dev because claims rules change faster than code/drafts.; HN: 'BCBS blames AI as nearly $1B in questionable hospital charges appear' (CNBC, 2026-10-01) — high-volume rule-driven billing produces large, systematic errors, which is exactly the failure mode a versioned spec + re-validation pass catches.; HN: 'You Know Who Hates AI? Insurance Claims Adjusters' (Wired, 138 pts, 2026-08-31) — the top-voted signal in this scan is distrust of opaque AI output; citation-to-rule is the mitigation, not better prose.; YC RFS 'The $15-an-Hour Expert' (Brad Flora) explicitly names insurance claims and medical billing as credential-bottleneck domains.
- **Customer:** Revenue-cycle leads at small practices, independent billing shops, and appeals teams who staff $15–22/hr associates without coding certifications. The org pays per seat; the associate is the user.
- **Next experiment:** Hand-encode ~15 clauses of one real payer's medical-necessity policy for a single CPT family, replay 10 historical cases against both the old and new spec versions, and count how many drafts materially change. If fewer than 2 of 10 change, the drift thesis is not worth building.
- **Architectural requirements:** Substantial. New domain models beyond current Case/Template: RuleSpec {id, payer, jurisdiction, effectiveFrom, effectiveTo}, RuleClause {specId, clauseId, text, citationUrl}, CaseRuleBinding {caseId, specVersionId, boundAt}, DraftCitation {draftSegmentId, clauseId}. Ships now as new exports (RULE_SPECS, CASE_RULE_BINDINGS) in src/lib/data.ts per invariant #2; the real target is a temporal-versioned Postgres schema (spec rows are append-only, never updated in place) with a read route handler src/app/api/rules/route.ts and a POST src/app/api/cases/[id]/rebind. Rule curation needs write access and therefore auth (curator vs caseworker roles) — no real provider in the scaffold, so build behind a fake session helper in src/lib/ and flag 'auth required'. Re-validating all bound cases on a version bump is a background job/queue: out of scope for codegen, file it and ship only the UI surface (a 'stale' badge on /cases plus a diff panel on /cases/[id]).
- **Confidence:** undefined

### 2. Appeal Packet Bench — denial letter to clause-cited appeal draft for non-credentialed advocates ([KAN-35](https://expert-on-demand.atlassian.net/browse/KAN-35))
- **Hypothesis:** A non-credentialed advocate working from a decomposed denial letter plus clause-level citations will produce appeal packets containing all plan-required elements at least 70% of the time, versus well under half when drafting from a generic LLM chat.
- **Evidence:** Launch HN: WorkDone (YC X25) 'AI Audit of Medical Charts' (79 pts, 2025-05-22) — validates that document-level AI audit + structured findings is a fundable wedge in this exact workflow.; Show HN: Evidex — RAG over PubMed/OpenAlex and SOAP Notes (36 pts, 2025-12-29) — small teams are shipping retrieval-grounded clinical drafting, so the retrieval substrate is commodity; the differentiator must be the appeal-structure spec.; HN: BCBS / ~$1B questionable charges (2026-10-01) and CureMD's pathology-billing AI (2025-08-07) — denial and dispute volume is the predictable downstream of automated billing.; YC RFS 'The $15-an-Hour Expert' names insurance claims and medical billing; the Wired adjuster piece (138 pts, 2026-08-31) shows the opposing side's resistance, which is why the product must target the advocate, not the payer.
- **Customer:** Patient-advocacy nonprofits, DOJ-accredited rep offices, and small billing companies where a $18/hr associate currently drafts appeals by hand from a faxed denial. The org pays; the associate uses.
- **Next experiment:** Collect 10 redacted denial letters. Have three non-specialists draft appeals with and without a 12-element appeal checklist. Blind-review by one working biller for element coverage. Two weeks, zero engineering.
- **Architectural requirements:** Moderate now, substantial later. MVP needs no file upload: paste-in denial text plus DenialRecord {id, caseId, payer, denialCode, citedPolicyRefs[]} and AppealPacket {id, denialId, segments: [{text, citationRef | 'model-inferred'}]} added to src/lib/data.ts. Drafting goes through a new route handler src/app/api/appeal/draft/route.ts that wraps src/lib/copilot.ts — never call Ollama from CopilotPanel (invariants #1 and #3). Persisting real denial letters means object storage + OCR + a retention policy, which is out of scope for codegen and must be flagged; the same holds for the audit log. This is PHI-adjacent: auth required, plus an append-only access log on every packet read — build the log table into the schema now even if it writes to an array. Human-in-the-loop is structural: AppealPacket has no 'submit' transition and the UI must render model-inferred segments visually distinct.
- **Confidence:** undefined

### 3. Form Spec Linter — machine-checkable per-form, per-jurisdiction requirement specs with a packet completeness check ([KAN-36](https://expert-on-demand.atlassian.net/browse/KAN-36))
- **Hypothesis:** Most rejected packets fail on mechanical spec violations (superseded form edition, wrong photo/format spec, missing translation, wrong fee), so a deterministic linter over curated specs will cut rejection-for-mechanical-reason by at least 50% relative to an LLM-draft-only workflow.
- **Evidence:** Show HN: visapics.org — a 4-model pipeline handling 952 photo specs across 172 countries (2025-09-29). Low points, but concrete proof the spec surface is enormous, per-country, and error-prone enough that someone built a dedicated product for one slice of it.; YC RFS 'The $15-an-Hour Expert' names immigration paperwork and benefits as the canonical credential-bottleneck domains.; YC RFS 'LLMs That Write Well' (Jared Friedman) argues current models are getting worse at prose — which is an argument against LLM drafting as the compliance mechanism, and for deterministic validation as the value core.; Skeptical note: this is the thinnest evidence base of the three. No HN signal shows immigration/benefits workers asking for this directly; the thesis rests on the RFS plus one 3-point Show HN.
- **Customer:** Immigration paralegals and DOJ-accredited representatives at small firms and nonprofit legal clinics, plus benefits navigators doing Medicaid/SNAP redeterminations. The clinic or firm pays per seat; the paralegal without a JD is the user.
- **Next experiment:** Encode specs for three high-volume forms (I-864 edition, one country's photo spec, one state Medicaid renewal) and replay 20 closed packets. Compare the linter's mechanical-defect catch rate against a paralegal's manual checklist pass. If the linter doesn't beat or clearly accelerate manual review, kill it.
- **Architectural requirements:** Moderate. Models: FormSpec {formId, edition, jurisdiction, effectiveFrom, effectiveTo, fields[], evidenceRequirements[], fileSpecs[]}, Packet {caseId, formSpecId, items[]}, CheckResult {packetId, ruleId, status, detail}. Lives in src/lib/data.ts (FORM_SPECS, PACKETS) with a pure validator in src/lib/validate.ts so the E2E suite can assert deterministically; expose it at src/app/api/validate/route.ts only when a client island needs it. Same temporal-versioning trap as Rule Drift Watch — form editions supersede, so rows must be append-only with effectiveFrom/effectiveTo and cases pinned to an edition; that pushes toward a real database. File handling is metadata-only in the MVP (docType + declared spec conformance), because storing passport photos and immigration packets requires object storage, encryption, and a deletion policy — flag it, do not build it. Superseded-edition sweeps across open packets are a background job: out of scope, file it. Auth required: packets are per-client and highly sensitive, so gate behind the fake session helper with a clientId claim.
- **Confidence:** undefined

## Generated feature code (verification)

### Rule Drift Watch — versioned payer/agency rule specs that re-open affected cases
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

### Appeal Packet Bench — denial letter to clause-cited appeal draft for non-credentialed advocates
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

### Form Spec Linter — machine-checkable per-form, per-jurisdiction requirement specs with a packet completeness check
- **Feature files:** `src/lib/formspecs.ts`, `src/app/packets/page.tsx`
- **Test specs:** `e2e/feature-form-spec-linter.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ✅ all generated specs pass
- **Architecture impact:** Moderate. Models: FormSpec {formId, edition, jurisdiction, effectiveFrom, effectiveTo, fields[], evidenceRequirements[], fileSpecs[]}, Packet {caseId, formSpecId, items[]}, CheckResult {packetId, ruleId, status, detail}. Lives in src/lib/data.ts (FORM_SPECS, PACKETS) with a pure validator in src/lib/validate.ts so the E2E suite can assert deterministically; expose it at src/app/api/validate/route.ts only when a client island needs it. Same temporal-versioning trap as Rule Drift Watch — form editions supersede, so rows must be append-only with effectiveFrom/effectiveTo and cases pinned to an edition; that pushes toward a real database. File handling is metadata-only in the MVP (docType + declared spec conformance), because storing passport photos and immigration packets requires object storage, encryption, and a deletion policy — flag it, do not build it. Superseded-edition sweeps across open packets are a background job: out of scope, file it. Auth required: packets are per-client and highly sensitive, so gate behind the fake session helper with a clientId claim.

## Convergence

Final full-suite run over every generated feature spec: **✅ all green**.

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
