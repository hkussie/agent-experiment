# Market scan — 2026-12-24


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

### 1. Rule-Cited Appeal Packets (pin the rule version, not the prose) ([KAN-65](https://expert-on-demand.atlassian.net/browse/KAN-65))
- **Hypothesis:** If an appeal packet is generated against an explicitly pinned, payer-specific denial-code rule card (citation + effective date) rather than a generic prompt, a non-credentialed advocate's packets will clear a working adjuster's 'no further info needed' bar at least 20 percentage points more often than a fluent-prompt baseline.
- **Evidence:** YC RFS 'The $15-an-Hour Expert' explicitly names insurance claims as a credential-bottleneck domain worth funding — this is thesis-level validation, not customer pull.; 'You Know Who Hates AI? Insurance Claims Adjusters' (HN, 138 pts, 2026-08-31) is the highest-engagement signal in today's set: resistance sits on the receiving side, so better prose is not the lever — matching the adjuster's checklist is.; 'Spec-driven AI development for insurance claims rule changes' (HN, 2026-11-04) implies payer rules are treated as versioned specs internally; a worker-side tool that ignores versioning is structurally mismatched.; 'BCBS blames AI as nearly $1B in questionable hospital charges appear' (CNBC via HN, 2026-10-01) shows payers scaling automated scrutiny, which mechanically increases denial and appeal volume.; Coverage Cat (YC S22, 54 pts) confirms consumers will delegate insurance paperwork to an agent — but it is a broker product, not casework tooling, so it does not validate appeals specifically.; Skeptical note: no source in this set quantifies first-pass appeal acceptance rates or willingness-to-pay for appeal tooling; the demand evidence is inference from payer-side AI adoption.
- **Customer:** Non-credentialed patient advocates, medical-billing follow-up staff at small practices, and independent claims consultants; the payer is the practice/advocacy firm (per-seat or per-appeal), with the patient as beneficiary but rarely the buyer.
- **Next experiment:** Wizard-of-Oz, no product code: collect 20 real denial letters, produce two packets each (generic prompt vs. hand-pinned rule card), blind-review by 3 working adjusters or 2 professional appeal writers scoring 'would you accept without requesting more info.' Kill if the lift is under 10 percentage points or reviewers cannot reliably tell which packet is which.
- **Architectural requirements:** Substantial but in-boundary. New exports in src/lib/data.ts: RULE_CARDS {id, payer_id, denial_code, jurisdiction, citation, source_url, version, effective_from, superseded_by} and DRAFTS {id, case_id, template_id, pinned_rule_card_versions[], model_id, generated_at, status: 'proposed'|'accepted'|'discarded', human_edit_diff}. Extend Case with appeal_deadline. lib/copilot.ts gains generateAppealPacket(args) that takes hydrated rule cards and case fields as plain arguments only — it must never import data.ts (invariant 2); a new src/app/api/drafts/route.ts does hydration and write-through saveDraft()/listDrafts() helpers in data.ts. Human-in-the-loop: a draft is immutable once accepted, edits stored as diffs, nothing auto-submitted. Migration path: rule_cards becomes a Postgres table with UNIQUE(payer_id, denial_code, effective_from) plus an append-only rule_versions table; drafts FK to the specific rule_version row, not the card — that FK is the whole product. Real payer-bulletin ingestion is a crawler + queue and is out of scope for codegen; generate only the pinned-card UI and draft surface. Auth required before any real case data (scoping per advocate org).
- **Confidence:** undefined

### 2. Span-Bound Code Pre-Audit for Chart Notes ([KAN-66](https://expert-on-demand.atlassian.net/browse/KAN-66))
- **Hypothesis:** If every AI-suggested CPT/ICD code must carry a character-offset citation into the stored note text and the UI refuses acceptance when no span resolves, a non-credentialed coder's unsupported-code rate falls by at least half versus a plain 'suggest codes' prompt, with no more than a 15% drop in codes accepted per note.
- **Evidence:** WorkDone (YC X25, AI Audit of Medical Charts, 79 pts) shows buyers already pay for automated chart audit — the audit logic exists and the downcoding/denial failure mode is real, which is exactly the pressure a pre-audit tool relieves.; 'BCBS blames AI as nearly $1B in questionable hospital charges appear' (2026-10-01) confirms payer-side AI is scanning for unsupported codes; the worker needs the same scan before submission, not after denial.; Evidex (RAG over PubMed and SOAP notes, 36 pts) shows retrieval over clinical text is commodity — the defensible surface is citation verification and refusal-to-suggest, not the model.; Skyvern (422 pts) demonstrates LLM+vision agents reliably reading structured documents, so chart ingestion is an engineering problem, not a research one.; Skeptical note: the CureMD pathology-billing post is 1 pt and shows incumbents already ship billing modules inside EHRs — distribution, not accuracy, is the likely killer. Nothing here proves a non-credentialed worker (rather than certified coders) is the buyer.
- **Customer:** Front-office and billing staff at small and mid-size practices who code without a CPC credential; buyer is the practice manager or a small RCM/billing outsourcer. Direct-to-worker is a plausible but unproven wedge.
- **Next experiment:** Take 30 de-identified chart notes and one non-credentialed billing worker recruited from a billing-ops community; run two conditions (plain suggest-codes vs. span-bound with hard refusal). Measure unsupported-code rate against a certified coder's adjudication. Kill if span binding does not at least halve unsupported codes. Build only the validator and a two-column diff view — no upload pipeline.
- **Architectural requirements:** Substantial. New data model in src/lib/data.ts: DOCUMENTS {id, case_id, text, mime, ingested_at} and CODE_SUGGESTIONS {id, document_id, code_system:'CPT'|'ICD10', code, span_start, span_end, rationale, verifiable:boolean}. Span offsets are Unicode code-point indices into the persisted text, so documents must live server-side and be re-read by id — sending text back from the client invalidates the citation. lib/copilot.ts returns unvalidated suggestions; a hand-rolled validator in src/lib/ (no zod — invariant 4 forbids new deps without an architectural note) rejects any suggestion whose text.slice(span_start, span_end) is empty or does not lexically overlap the rationale. New src/app/api/documents/route.ts for upload via FormData; storage starts as a field in the data.ts array and migrates to Postgres documents table + S3-compatible object store with the note text cached for span stability and content-hash versioning when notes are amended. Two hard flags: CPT is AMA-licensed, so the code table has licensing implications, and OCR/browser automation of payer portals is explicitly out of scope — the human types and submits.
- **Confidence:** undefined

### 3. Staleness Ledger: flag cases filed on superseded rules and form editions ([KAN-67](https://expert-on-demand.atlassian.net/browse/KAN-67))
- **Hypothesis:** If every case pins the rule-card and form-edition versions it was drafted against, and the case list surfaces 'N cases now cite a superseded rule/edition' automatically, an advocate will catch at least one materially stale case per month that they would otherwise have missed.
- **Evidence:** YC RFS names immigration paperwork and benefits alongside insurance claims as credential-bottleneck work — domains where form editions and fee schedules change on published schedules.; 'Spec-driven AI development for insurance claims rule changes' (HN, 2026-11-04) is direct evidence that rule churn is a felt operational problem, not a hypothetical.; Visapics (3 pts, 2025-09-29) documents a 4-model pipeline covering 952 photo specs across 172 countries — a concrete example of how heterogeneous and version-fragmented procedural specs are in immigration work.; The adjuster-backlash thread (138 pts) implies rework cost when a submission is procedurally wrong; staleness is the cheapest cause of that rework to eliminate.; Skeptical note: this is the weakest evidence set of the three. No source shows anyone paying for staleness detection specifically; it is more plausibly a retention feature inside the appeal tool than a standalone acquisition wedge.
- **Customer:** Solo and small-firm immigration/benefits paralegals and accredited representatives carrying 30–150 open cases; buyer is the firm owner. Value is avoided re-filings and RFEs, which have a hard dollar and calendar cost.
- **Next experiment:** No software. Email 10 advocates a weekly spreadsheet asking one question: 'Did you discover this week that a case was filed on a superseded form edition, fee, or local rule?' Kill if the rate is below roughly 1 per worker per month, or if everyone says their case-management system already warns them.
- **Architectural requirements:** Moderate, but with two traps. Extend Case with pinned_versions {rule_card_versions[], form_edition_versions[], facts_as_of} and add FORM_EDITIONS {id, agency, form_number, edition_date, supersedes_id, source_url} to src/lib/data.ts. New pure module src/lib/freshness.ts computes status from dates only — it must take `now` as an explicit argument (or read a test-controlled clock) or the Playwright suite becomes non-deterministic, which is the single most likely way this feature breaks CI. No queues needed for the honest v1: staleness is a function of stored dates; the part that needs background jobs is polling agency sources for new editions, which is explicitly out of scope and belongs in architecture_impact. Migration: form_editions as an append-only table with a supersedes_id self-FK, plus a case_pinned_versions join table indexed on (entity_type, entity_version_id) so the 'which open cases are affected' query is an index scan, not a client-side filter over CASES. Auth required — case scoping is the whole point. New e2e/freshness.spec.ts must cover the empty state, the stale badge, and the superseded-chain display.
- **Confidence:** undefined

## Generated feature code (verification)

### Rule-Cited Appeal Packets (pin the rule version, not the prose)
Status: **codegen failed: unparseable LLM JSON (first 200 chars): {"feature_slug":"rule-cited-appeal-packets","architecture_impact":"Adds a versioned rule-card model and an append-only draft ledger behind the existing mock per** — no verified code in this PR; see ticket for the idea.

### Span-Bound Code Pre-Audit for Chart Notes
- **Feature files:** `src/components/PreAuditReview.tsx`, `src/app/cases/[id]/preaudit/page.tsx`
- **Test specs:** `e2e/feature-span-bound-code-preaudit.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ❌ 1 failing — see artifacts
- **Architecture impact:** Substantial. New data model in src/lib/data.ts: DOCUMENTS {id, case_id, text, mime, ingested_at} and CODE_SUGGESTIONS {id, document_id, code_system:'CPT'|'ICD10', code, span_start, span_end, rationale, verifiable:boolean}. Span offsets are Unicode code-point indices into the persisted text, so documents must live server-side and be re-read by id — sending text back from the client invalidates the citation. lib/copilot.ts returns unvalidated suggestions; a hand-rolled validator in src/lib/ (no zod — invariant 4 forbids new deps without an architectural note) rejects any suggestion whose text.slice(span_start, span_end) is empty or does not lexically overlap the rationale. New src/app/api/documents/route.ts for upload via FormData; storage starts as a field in the data.ts array and migrates to Postgres documents table + S3-compatible object store with the note text cached for span stability and content-hash versioning when notes are amended. Two hard flags: CPT is AMA-licensed, so the code table has licensing implications, and OCR/browser automation of payer portals is explicitly out of scope — the human types and submits.

### Staleness Ledger: flag cases filed on superseded rules and form editions
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

## Convergence

Final full-suite run: **❌ 1 failing**:
- feature-span-bound-code-preaudit.spec.ts › span-bound code pre-audit › resolvable citations are rendered as non-empty span marks inside the server-held note

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
