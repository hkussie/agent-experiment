# Market scan — 2026-12-07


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

### 1. Policy Drift Radar: diff payer rule updates against open cases ([KAN-22](https://expert-on-demand.atlassian.net/browse/KAN-22))
- **Hypothesis:** If a casework tool shows a non-credentialed appeals specialist exactly which of their open cases are invalidated by a payer policy or fee-schedule change, they will amend/refile more cases per week than a control group working from payer bulletins alone.
- **Evidence:** HN: 'Spec-driven AI development for insurance claims rule changes [video]' — the practitioner framing is that claims logic lives in specs that change, not in the model; the hard artifact is the rule diff, not the prose.; HN: 'BCBS blames AI as nearly $1B in questionable hospital charges appear' (CNBC) — dollar-scale evidence that rule/billing mismatch goes undetected until audit.; YC RFS 'The $15-an-Hour Expert' names insurance claims explicitly as a domain where a credential, not capability, is the bottleneck.; Counter-signal to respect: 'You Know Who Hates AI? Insurance Claims Adjusters' (138 pts) — carrier-side adjusters reject tools that read as auto-adjudication; this idea must be worker-side and proposal-only, matching the human-in-the-loop invariant.
- **Customer:** Appeals/claims specialists at billing companies, RCM firms, and policyholder-side advocacy shops — smart non-credentialed staff who currently re-read payer bulletins by hand. They feel the pain; their employer pays, per seat, because each recovered claim is directly billable.
- **Next experiment:** Take 3 real payer policy PDFs plus 20 synthetic open cases. Have one target user manually identify affected cases (time it), then run a Wizard-of-Oz version where you hand them a diff table produced by hand/LLM offline. Invalidate if they cannot find more than 2 affected cases per policy update, or if the diff is wrong more than 1 in 10 times — wrong rule diffs are worse than no tool.
- **Architectural requirements:** Substantial but incremental. New persistence entities behind the existing lib/data.ts boundary: PolicyVersion { id, payerId, docTitle, effectiveDate, supersedesId, rawText, ingestedAt } and PolicyDiff { id, fromVersionId, toVersionId, changeType, cptCode?, field, oldValue, newValue, confidence }. Case gains affectedByDiffIds: string[] derived, never hand-edited. Migration path: add POLICY_VERSIONS and POLICY_DIFFS exports to lib/data.ts now as seed arrays; the DB schema is two tables plus a join table case_policy_impact(caseId, diffId, status). Ingestion needs a route handler at src/app/api/policies/ingest/route.ts that accepts a PDF/text upload — client components must not call any extraction service directly; the handler does text extraction and diffing server-side. Real PDF parsing and long-document diffing will eventually need a queue (flag as out of scope for codegen; ship synchronous with a size cap and a visible 'processing' state). Recompute-on-write must stay a server concern; copilot.ts consumes only the diff DTO, never lib/data.ts. Auth required before real payer documents (they are often licensed/contract-restricted) — gate behind the fake session helper in lib/ for now. E2E: e2e/feature-policy-drift.spec.ts covering ingest, diff table, and affected-case triage; data-testid on every row action.
- **Confidence:** undefined

### 2. Denial-to-Evidence Checklist: turn a CARC/RARC code into the exact missing documentation ([KAN-23](https://expert-on-demand.atlassian.net/browse/KAN-23))
- **Hypothesis:** If the copilot converts a denial code into a payer-specific evidence checklist attached to the case file, a non-credentialed biller will produce a first-pass appeal that survives payer review more often than one written freehand, measured on 20 real denials.
- **Evidence:** HN: 'Launch HN: WorkDone (YC X25) – AI Audit of Medical Charts' (79 pts) — validates that chart-vs-claim auditing is a funded wedge and that the unit of value is a specific chart deficiency, not a chat answer.; HN: 'AI-powered pathology billing system for EHR platforms' and the BCBS $1B questionable-charges story — both point at documentation gaps, not coding errors, as the recurring failure.; YC RFS 'The $15-an-Hour Expert' lists medical billing as a target domain where AI substitutes for certification.; Skeptical note: CARC/RARC code→meaning is a published, deterministic table — that part is not a moat and must not be model-generated. Differentiation is payer medical policy per code, which is versioned and messy.
- **Customer:** Small billing shops and in-house billers at 1–10 provider practices who cannot afford certified coders. The biller feels the rework pain; the practice owner pays because denied claims are pure lost revenue with a hard deadline.
- **Next experiment:** Collect 20 real (de-identified) denial notices. Build the checklist by hand from published CARC/RARC plus payer policy PDFs and give it to two billers. Measure appeal acceptance vs. their last 20 freehand appeals. Invalidate if the checklist adds no documentation element the biller wouldn't have found, or if payer policy for the top 5 codes cannot be located publicly — that would mean the moat does not exist.
- **Architectural requirements:** Moderate; deterministic-first. Add DenialCode { code, system: 'CARC'|'RARC', shortText, category } and PayerEvidenceRule { id, payerId, code, requiredDocType, policyRef, effectiveDate } as exports in lib/data.ts (DB: two tables, unique index on (payerId, code, effectiveDate)). Case gains denialCode? and evidenceItems: { id, label, status: 'missing'|'attached'|'n/a', sourceDocId? }[]. The code→meaning lookup must be a pure function in lib/ with no LLM call — that keeps it unit-verifiable and cheap; only the narrative appeal draft goes through lib/copilot.ts. No new persistence writes outside lib/data.ts; the checklist toggle is a server action or route handler under src/app/api/cases/[id]/evidence/route.ts. Document attachment implies storage — flag object storage + signed URLs as an integration, and note that PII/PHI means auth and an audit trail (who viewed which chart) are required before any real data; ship behind the fake session helper. Queue not needed. E2E: e2e/feature-denial-checklist.spec.ts asserting a known code renders the right required docs and that toggling a doc persists across reload.
- **Confidence:** undefined

### 3. Coverage Finder: a policyholder-side second reader that hunts for coverage the carrier's tool missed ([KAN-24](https://expert-on-demand.atlassian.net/browse/KAN-24))
- **Hypothesis:** If public adjusters and policyholder attorneys run a dec page plus loss narrative through a coverage-clause matcher, they will open additional claim lines or theories in at least 1 of 4 files that they had marked closed — work they would not have found by manual re-reading.
- **Evidence:** HN: 'You Know Who Hates AI? Insurance Claims Adjusters' (Wired, 138 pts) — the strongest signal in the set, and it is a demand signal in disguise: carrier-side AI is deployed to deny/expedite, so the adversarial side has no equivalent leverage.; HN: 'Launch HN: Coverage Cat (YC S22) – Umbrella insurance via your personal agent' (54 pts) — proves individuals will delegate policy interpretation to an agent, but it sits on the buy side, leaving the claim-dispute side open.; YC RFS 'The $15-an-Hour Expert' — the adjuster's credential (coverage interpretation) is the exact bottleneck; a paralegal-level worker with clause retrieval can do the first pass.; Skeptical note: this is a contingency-fee, low-volume business; the buyer is a small firm, not a consumer. And a wrong coverage theory is malpractice-adjacent — output must cite the clause verbatim or it is unusable.
- **Customer:** Public adjusters (typically 2–15 person firms) and plaintiff-side first-party property attorneys. The adjuster feels the pain of re-reading policies under deadline; the firm pays per file and takes 10–20% contingency, so one recovered line pays for a year of seats.
- **Next experiment:** Get 8 closed claim files from one public adjuster. Run a clause-retrieval pass and have the adjuster mark each surfaced theory as 'already considered / new / wrong'. Invalidate if 'new and defensible' is under 1 per 4 files, or if any theory lacks a verbatim clause citation — that failure rate kills trust permanently.
- **Architectural requirements:** Heaviest of the three, and mostly blocked on auth + ingestion. Data model behind lib/data.ts: Policy { id, carrier, formNumbers: string[], effectiveDate, jurisdiction }, Clause { id, policyId, formNumber, sectionRef, verbatimText, perils: string[] }, LossNarrative { id, caseId, facts }, CoverageTheory { id, caseId, clauseId, rationale, verbatimQuote, verdict: 'new'|'considered'|'rejected', reviewerId? }. DB: four tables plus a pgvector (or tsvector for MVP) index on clause verbatimText — semantic retrieval over clauses is the actual technical requirement, and Postgres full-text is the no-new-dependency starting point; adding a vector index is an explicit architectural note. Needs a route handler at src/app/api/coverage/match/route.ts that does retrieval server-side; never call the LLM from the client and never let the model restate a clause — the UI must render the cited text from the DB column, with the model output limited to rationale. Ingestion of policy PDFs → object storage + async extraction → queue territory: flag as out of scope for codegen, ship paste-text-only first. Auth and per-firm tenancy are mandatory before real policy data (contracts, PII); implement behind the fake session helper with a firmId key on every record so the swap to real auth is a header change, not a schema change. E2E: e2e/feature-coverage-finder.spec.ts must assert that every theory renders a verbatim quote matching the stored clause row and that 'rejected' verdicts persist.
- **Confidence:** undefined

## Generated feature code (verification)

### Policy Drift Radar: diff payer rule updates against open cases
- **Feature files:** `src/lib/policy.ts`, `src/app/api/policies/ingest/route.ts`, `src/app/policies/page.tsx`
- **Test specs:** `e2e/feature-policy-drift.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ✅ all generated specs pass
- **Architecture impact:** Substantial but incremental. New persistence entities behind the existing lib/data.ts boundary: PolicyVersion { id, payerId, docTitle, effectiveDate, supersedesId, rawText, ingestedAt } and PolicyDiff { id, fromVersionId, toVersionId, changeType, cptCode?, field, oldValue, newValue, confidence }. Case gains affectedByDiffIds: string[] derived, never hand-edited. Migration path: add POLICY_VERSIONS and POLICY_DIFFS exports to lib/data.ts now as seed arrays; the DB schema is two tables plus a join table case_policy_impact(caseId, diffId, status). Ingestion needs a route handler at src/app/api/policies/ingest/route.ts that accepts a PDF/text upload — client components must not call any extraction service directly; the handler does text extraction and diffing server-side. Real PDF parsing and long-document diffing will eventually need a queue (flag as out of scope for codegen; ship synchronous with a size cap and a visible 'processing' state). Recompute-on-write must stay a server concern; copilot.ts consumes only the diff DTO, never lib/data.ts. Auth required before real payer documents (they are often licensed/contract-restricted) — gate behind the fake session helper in lib/ for now. E2E: e2e/feature-policy-drift.spec.ts covering ingest, diff table, and affected-case triage; data-testid on every row action.

### Denial-to-Evidence Checklist: turn a CARC/RARC code into the exact missing documentation
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

### Coverage Finder: a policyholder-side second reader that hunts for coverage the carrier's tool missed
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

## Convergence

Final full-suite run over every generated feature spec: **✅ all green**.

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
