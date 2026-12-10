# Market scan — 2026-12-09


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

### 1. Policy Drift Guard — drafts pinned to immutable policy-version snapshots ([KAN-31](https://expert-on-demand.atlassian.net/browse/KAN-31))
- **Hypothesis:** If every generated draft sentence carries a pinned citation to the exact payer/agency policy version it was derived from, caseworkers will discard or fully rewrite fewer drafts after a mid-case policy update than with unpinned drafts.
- **Evidence:** YC RFS 'The $15-an-Hour Expert' (Brad Flora) explicitly names benefits, insurance claims, medical billing, and immigration paperwork as credential-bottleneck work — the exact domains where rule text changes constantly.; HN item 'Spec-driven AI development for insurance claims rule changes [video]' (2026-11-04) frames claims logic as a *spec* that changes, i.e. the maintenance problem is rule versioning, not model quality (only 1 pt — weak as a demand signal, strong as a framing signal).; CNBC via HN (2026-10-01): 'BCBS blames AI as nearly $1B in questionable hospital charges appear' — retroactive review invalidating earlier AI-assisted determinations is a live, quantified cost.; Wired via HN, 138 pts (2026-08-31): 'You Know Who Hates AI? Insurance Claims Adjusters' — the objection is opacity about what source the AI actually read, not automation itself.; CasePilot already has Template + CopilotPanel (drafts as proposals, never auto-submitted), so versioned rule citations are an extension of the existing domain model, not a new product.
- **Customer:** Non-credentialed caseworker at a TPA, benefits-advocacy nonprofit, or small claimant-side firm feels the pain (rewrites denials by hand); the payer-side compliance lead or firm owner pays, because an outdated-citation denial is an appeal and an audit finding.
- **Next experiment:** Paper test in under a week: take 5 real draft denial/appeal letters and their 3 underlying policy PDFs, one of which was superseded mid-case. Ask 3 advocacy caseworkers to point at which version each sentence came from and what changed. If they can't or won't, the citation pinning is worthless and the idea dies before any code.
- **Architectural requirements:** Substantial persistence change. Extend the boundary in src/lib/data.ts with new exports POLICY_VERSIONS, DRAFT_CITATIONS, REVALIDATION_EVENTS alongside CASES/TEMPLATES. Schema: policy_version(id, payer, policy_no, edition, effective_from, effective_to, source_url, content_hash, supersedes_id) and draft_citation(draft_id, sentence_idx, policy_version_id, span_start, span_end) with an append-only revalidation_event(draft_id, from_version_id, to_version_id, verdict, created_at). Breaking change: lib/copilot.ts must return {text, citations[]} instead of a string — CopilotPanel and its e2e spec must be updated in the same PR. Policy ingestion (scheduled fetch + hash + diff of source PDFs) is a background job/queue and is explicitly OUT OF SCOPE for codegen — build only the consumer UI and file ingestion in architecture_impact. Real deployment needs auth (per-tenant policy corpora are licensed content); ship behind the fake session helper.
- **Confidence:** medium

### 2. Preflight — machine-checkable form specs that catch deterministic rejections before submission ([KAN-32](https://expert-on-demand.atlassian.net/browse/KAN-32))
- **Hypothesis:** At least half of first-submission rejections in immigration and benefits packets are deterministic spec violations (photo dimensions, file size, fee amount, form edition date, signature page placement) that can be caught by pure functions with no model in the loop.
- **Evidence:** visapics.org (Show HN, 2025-09-29): a '4-model AI pipeline that handles 952 photo specs across 172 countries' — the interesting fact isn't the models, it's that 952 hard specs exist as data and are being handled with LLMs anyway, i.e. an expensive solution to what is largely a lookup/validation problem.; YC RFS names immigration paperwork as a canonical credential-bottleneck domain — submittable artifacts, high rejection cost, non-credentialed preparers already doing the work.; HN 'The State of NH Is Now Powered by Gemini' (2025-11-05) — agency portals and form editions churn, so a versioned spec registry is a durable asset rather than a one-off script.; HN 'AI image editing transforms German job applications' (2025-09-23) — document-authenticity and tamper checks belong in the same preflight pass, adjacent to the same file-inspection surface.; CasePilot's existing /templates route and Template type are the natural home; this adds a deterministic layer, it does not require a model.
- **Customer:** Immigration paralegal or benefits navigator doing high-volume packet assembly feels the rework (refiled packets, lost filing windows); the small law firm or legal-aid org pays per seat, because a rejected packet burns staff hours and a filing deadline.
- **Next experiment:** Collect 20 real rejection/RFE notices from one immigration firm and one benefits org. Classify each stated reason as deterministic (checkable from file metadata or field value) or judgment. If under 50% are deterministic, the hypothesis is falsified — two weeks, no code.
- **Architectural requirements:** Moderate, and the best fit for the current stack. Extend Template in src/lib/types.ts with constraints: FormConstraint[] as a discriminated union (photo_dimensions | file_max_bytes | field_regex | edition_date_min | required_signature_page | fee_amount_match). Add POST /api/validate under src/app/api/** that runs pure validator functions over uploaded file metadata and form field values server-side — satisfies invariant 3, needs no external services and no new npm deps (Node 18+ File/Blob APIs suffice). Persistence: FORM_SUBMISSIONS export in src/lib/data.ts, schema submission(id, template_id, case_id, created_at, checks jsonb, status). Hard limit to flag: actual file bytes must NOT live in the mock arrays — real storage needs object storage (S3/Blob) with signed uploads, out of scope for codegen. Auth required for real filer data (non-citizen PII) — build behind the fake session helper and flag it. Every validator gets a data-testid and e2e/preflight.spec.ts.
- **Confidence:** medium

### 3. Call-in intake copilot — phone intake becomes a transcript-grounded case draft ([KAN-33](https://expert-on-demand.atlassian.net/browse/KAN-33))
- **Hypothesis:** Caseworkers capturing claimant intake by phone with a transcript-grounded draft produce complete case records in under half the typing time, with no drop in required-field completeness.
- **Evidence:** Zirco.ai (HN, 2026-03-15): 'AI employee for dental front desk operations' — front-desk phone work in an adjacent benefits/eligibility context is already being automated, so the interface expectation is being set now (1 pt — early, weak).; Speko (YC S26, Launch HN, 118 pts, 2026-08-17): 'OpenRouter for Voice AI' — voice model routing is commoditizing, which pushes value to the domain layer (intake schema, consent, case record) rather than the audio pipeline.; Respan (YC W24, 53 pts, 2026-10-20): an open-source Rust AI gateway — inference plumbing is a commodity; the moat has to be the casework model, not the gateway.; YC RFS '$15-an-Hour Expert': the thesis is non-credentialed workers backed by AI doing expert work; the intake call is the highest-volume, lowest-credential step in every one of the named domains.; Skeptical counter-signal: the 'AI copilot for caseworkers' source returned zero items — there is no HN demand evidence for this specific product, only adjacency. Treat as unvalidated.
- **Customer:** Legal-aid and benefits intake staff (often volunteers without credentials) feel the pain of retyping a 25-minute call into a form; the org's operations lead pays, because intake throughput caps how many claimants the org can serve.
- **Next experiment:** One week, zero build: record 10 consented real intake calls, transcribe with an off-the-shelf service, and have the caseworker fill a Case from the transcript. Measure minutes-to-complete and required-field completeness against their last 10 typed cases. If completeness drops or time doesn't halve, kill it.
- **Architectural requirements:** Heaviest of the three, mostly out of scope for codegen. Needs: (a) a multipart upload route handler at src/app/api/intake/**, (b) server-only transcription + diarization integration with the key in env — never called from a client component, satisfying invariant 3, (c) async transcription for calls over ~60s, which is a job/queue and is explicitly OUT OF SCOPE for codegen (file it in architecture_impact; ship a synchronous stub adapter behind a lib/transcribe.ts interface so the boundary exists), (d) persistence: call_session(id, case_id, audio_uri, transcript jsonb, consent_captured_at, retention_expires_at) with the audio_uri pointing at object storage, not the mock arrays. lib/copilot.ts stays the only draft generator — it consumes transcript JSON and returns a draft explicitly labeled unverified. Auth required plus a hard consent-capture record; two-party-consent states mean the consent field is a legal prerequisite, not a nicety.
- **Confidence:** low

## Generated feature code (verification)

### Policy Drift Guard — drafts pinned to immutable policy-version snapshots
- **Feature files:** `src/lib/policy.ts`, `src/lib/copilot.ts`, `src/components/CopilotPanel.tsx`
- **Test specs:** `e2e/feature-policy-drift-guard.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ✅ all generated specs pass
- **Architecture impact:** Substantial persistence change. Extend the boundary in src/lib/data.ts with new exports POLICY_VERSIONS, DRAFT_CITATIONS, REVALIDATION_EVENTS alongside CASES/TEMPLATES. Schema: policy_version(id, payer, policy_no, edition, effective_from, effective_to, source_url, content_hash, supersedes_id) and draft_citation(draft_id, sentence_idx, policy_version_id, span_start, span_end) with an append-only revalidation_event(draft_id, from_version_id, to_version_id, verdict, created_at). Breaking change: lib/copilot.ts must return {text, citations[]} instead of a string — CopilotPanel and its e2e spec must be updated in the same PR. Policy ingestion (scheduled fetch + hash + diff of source PDFs) is a background job/queue and is explicitly OUT OF SCOPE for codegen — build only the consumer UI and file ingestion in architecture_impact. Real deployment needs auth (per-tenant policy corpora are licensed content); ship behind the fake session helper.

### Preflight — machine-checkable form specs that catch deterministic rejections before submission
- **Feature files:** `src/app/api/preflight/route.ts`, `src/app/preflight/page.tsx`
- **Test specs:** `e2e/feature-preflight-validator.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ✅ all generated specs pass
- **Architecture impact:** Moderate, and the best fit for the current stack. Extend Template in src/lib/types.ts with constraints: FormConstraint[] as a discriminated union (photo_dimensions | file_max_bytes | field_regex | edition_date_min | required_signature_page | fee_amount_match). Add POST /api/validate under src/app/api/** that runs pure validator functions over uploaded file metadata and form field values server-side — satisfies invariant 3, needs no external services and no new npm deps (Node 18+ File/Blob APIs suffice). Persistence: FORM_SUBMISSIONS export in src/lib/data.ts, schema submission(id, template_id, case_id, created_at, checks jsonb, status). Hard limit to flag: actual file bytes must NOT live in the mock arrays — real storage needs object storage (S3/Blob) with signed uploads, out of scope for codegen. Auth required for real filer data (non-citizen PII) — build behind the fake session helper and flag it. Every validator gets a data-testid and e2e/preflight.spec.ts.

### Call-in intake copilot — phone intake becomes a transcript-grounded case draft
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

## Convergence

Final full-suite run over every generated feature spec: **✅ all green**.

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
