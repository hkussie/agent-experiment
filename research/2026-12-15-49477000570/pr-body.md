# Market scan — 2026-12-15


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

### 1. Citation-Locked Drafts — every Copilot sentence must pin to a source document ([KAN-39](https://expert-on-demand.atlassian.net/browse/KAN-39))
- **Hypothesis:** If Copilot drafts render as sentences with explicit source pins and visibly flagged unsupported sentences, caseworkers will accept drafts with fewer edits than with freeform drafts (because they verify instead of rewrite).
- **Evidence:** YC RFS 'LLMs That Write Well' (Jared Friedman): current models 'really do sound more robotic than the models from 2024 and 2025' — long freeform prose is the wrong unit of output; constrained, checkable segments are.; HN 138 pts, Wired 2026-08-31 'You Know Who Hates AI? Insurance Claims Adjusters' — practitioners' stated grievance is AI judgment they cannot trace.; Show HN Evidex (2025-12-29) ships RAG over PubMed/OpenAlex + SOAP notes; grounding-plus-citation is already the accepted pattern in clinical search, not a differentiator there but a baseline here.; YC W2027 framing: 'AI's biggest bottlenecks are moving beyond the models' — value accrues to the verification layer, not the generator.
- **Customer:** Non-credentialed caseworkers in benefits/claims prep who must personally sign off on a draft; the payer is the agency or BPO owner eating rework and QA cost per case.
- **Next experiment:** Ship two CopilotPanel variants behind a fake session helper in lib/: (A) current string stub, (B) {sentences:[{text, citationIds}]} resolved against a seeded document list on the case. Run 10 caseworkers × 3 seeded cases; measure time-to-accepted-draft and % of sentences edited. Invalidate if edit rate drops <25%.
- **Architectural requirements:** Types (lib/types.ts): add SourceDoc {id, caseId, kind, title, locator} and change CopilotDraft from string to {sentences: {id, text, citationIds: string[]}[]}. Persistence: new SOURCES export in src/lib/data.ts alongside CASES/TEMPLATES — no other module declares it. lib/copilot.ts keeps its async signature but returns the structured shape so it can later be swapped for a route handler without touching CopilotPanel (boundary invariant #2 preserved). No new npm deps; no auth (fake session). Later for real: POST /api/copilot/draft, DB tables documents(id, case_id, blob_key, ocr_status), draft_sentences(draft_id, seq, text), citations(sentence_id, doc_id, span_start, span_end, quoted_text). Document upload + OCR requires object storage and a queue — out of scope for codegen; ship upload UI against a stub extractor and file it.
- **Confidence:** medium

### 2. Rule-Version Pins — flag open cases whose drafts went stale after a policy bulletin ([KAN-40](https://expert-on-demand.atlassian.net/browse/KAN-40))
- **Hypothesis:** If every case records the rulebook version its draft was built against and the case view surfaces a 'stale — rule changed' banner with a field-level diff, pre-submission rejections will fall versus a workflow with no version pin.
- **Evidence:** HN 2026-11-04 'Spec-driven AI development for insurance claims rule changes [video]' — teams are already treating rule churn as spec diffs rather than prompt edits (weak, 1 pt, but directionally specific).; CNBC 2026-10-01 'BCBS blames AI as nearly $1B in questionable hospital charges appear' — payer-side automated review means submissions are graded against machine-readable rules; a stale draft is a denial, not a nitpick.; Wired 2026-08-31: adjusters object to opaque AI judgment — versioned, diffable rules are the auditable counter-position.; YC RFS W2027: bottlenecks moving 'into the real economy' via financial systems; claims adjudication is exactly that layer.
- **Customer:** Revenue-cycle and claims-prep leads plus immigration-paperwork shops assembling packets against a specific form edition; payer is the operator per seat, value measured in rework cycles avoided.
- **Next experiment:** Seed two RULE_SETS versions in lib/data.ts (v2 changes 3 of ~12 fields) and pin 20 mock cases to v1. Five-minute unmoderated test with 5 operators: can they find the stale banner and articulate what changed without help? Invalidate if <60% identify the changed fields.
- **Architectural requirements:** Types: RuleSet {id, jurisdiction, payer, version, effectiveAt, fields: RuleField[]}, RuleField {key, label, constraint}, plus case.ruleSetId + case.ruleVersion on Case. Persistence: RULE_SETS export in src/lib/data.ts; staleness and diff computed in a new pure module src/lib/rules.ts, consumed by app/cases/[id]/page.tsx — no state in components. Later: GET /api/rules and POST /api/rules/ingest route handlers; DB tables rule_sets(id, jurisdiction, payer), rule_versions(id, rule_set_id, effective_at, fields jsonb), case_rule_pins(case_id, rule_version_id), and a materialized stale_cases view. Real ingestion of payer bulletins needs scheduled jobs + PDF extraction (queue) — explicitly out of scope; generate only the pin, banner, and diff surface. Auth/tenancy required before any real payer data.
- **Confidence:** low

### 3. Form Spec Compiler — deterministic field-level validation of intake packets before a human submits ([KAN-41](https://expert-on-demand.atlassian.net/browse/KAN-41))
- **Hypothesis:** If packet fields are validated against an encoded per-form spec (constraints plus cross-field consistency rules) instead of an LLM read-through, mechanical-error rejections fall below 2% on a seeded 50-packet sample.
- **Evidence:** Show HN 2025-09-29 visapics.org: '4-model AI pipeline that handles 952 photo specs across 172 countries' — someone stood up a whole ML pipeline just for photo constraints, evidence that per-form specs are the actual product surface.; YC RFS '$15-an-Hour Expert': explicitly names immigration paperwork and benefits as credential-bottleneck domains where non-credentialed workers get AI backup.; Jared Friedman RFS ('LLMs That Write Well'): models are unreliable prose generators — mechanical conformance checks should be deterministic code, not generation.; Launch HN WorkDone (YC X25), 79 pts, AI audit of medical charts — audit/check sells as a distinct surface from drafting, supporting a checker-first wedge.
- **Customer:** Paralegals, accredited representatives, and benefits caseworkers assembling packets; payer is the firm or agency buying per-seat to cut rework and resubmission cycles.
- **Next experiment:** Encode 2 real forms (one immigration, one benefits-style) as 25–40 constraints in a pure TS module, run against 30 mock packets with injected errors, measure recall and false-positive rate. Invalidate if recall <90% or if >3 constraints can only be encoded as a human judgment call.
- **Architectural requirements:** Types: FormSpec {id, version, fields: FieldConstraint[], crossRules}, FieldConstraint {key, type, regex?, requiredIf?, maxAgeDays?, enumValues?}, ValidationFinding {fieldKey, severity, message}. Persistence: FORM_SPECS and PACKETS exports in src/lib/data.ts (interface stays the module's exports, per invariant #2); validator in src/lib/validate.ts is pure/synchronous so it can move behind POST /api/packets/validate later with no call-site change. New route /packets/[id] with data-testid on every field and finding, plus e2e/packets.spec.ts. No auth, no queue, no new deps. DB later: form_specs(id, version, jsonb), packets(case_id, form_spec_id, status), validation_runs(packet_id, spec_version, findings jsonb) — spec versioning is mandatory for auditability of what was checked.
- **Confidence:** medium

## Generated feature code (verification)

### Citation-Locked Drafts — every Copilot sentence must pin to a source document
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

### Rule-Version Pins — flag open cases whose drafts went stale after a policy bulletin
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

### Form Spec Compiler — deterministic field-level validation of intake packets before a human submits
- **Feature files:** `src/lib/form-spec.ts`
- **Test specs:** `e2e/feature-form-spec-compiler.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ❌ 3 failing — see artifacts
- **Architecture impact:** Types: FormSpec {id, version, fields: FieldConstraint[], crossRules}, FieldConstraint {key, type, regex?, requiredIf?, maxAgeDays?, enumValues?}, ValidationFinding {fieldKey, severity, message}. Persistence: FORM_SPECS and PACKETS exports in src/lib/data.ts (interface stays the module's exports, per invariant #2); validator in src/lib/validate.ts is pure/synchronous so it can move behind POST /api/packets/validate later with no call-site change. New route /packets/[id] with data-testid on every field and finding, plus e2e/packets.spec.ts. No auth, no queue, no new deps. DB later: form_specs(id, version, jsonb), packets(case_id, form_spec_id, status), validation_runs(packet_id, spec_version, findings jsonb) — spec versioning is mandatory for auditability of what was checked.

## Convergence

Final full-suite run: **❌ 3 failing**:
- feature-form-spec-compiler.spec.ts › Form Spec Compiler — packet validation › packet detail loads with form spec version and fields
- feature-form-spec-compiler.spec.ts › Form Spec Compiler — packet validation › validation produces findings with severity and message
- feature-form-spec-compiler.spec.ts › Form Spec Compiler — packet validation › validation is deterministic across reloads

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
