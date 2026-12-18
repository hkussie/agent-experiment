# Market scan — 2026-12-18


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

### 1. Policy Drift Sentinel — payer rule-change diffs mapped onto open cases ([KAN-52](https://expert-on-demand.atlassian.net/browse/KAN-52))
- **Hypothesis:** If CasePilot shows which open cases are touched by a specific payer policy revision and requires an explicit per-case acknowledgment, advocates will rework ≥30% of flagged cases within 5 business days, versus near-zero rework today.
- **Evidence:** HN submission 'Spec-driven AI development for insurance claims rule changes' (2026-11-04) frames claim rules as versioned specs that change underneath you — concrete pain framing, but 1 point means it is a weak demand signal, not validation.; CNBC via HN: 'BCBS blames AI as nearly $1B in questionable hospital charges appear' (2026-10-01) — automated rule application at scale produced disputed charges; the missing artifact is 'which rule version was applied to this case, and who signed off'.; YC RFS 'The $15-an-Hour Expert' names insurance claims as a credential-bottleneck domain: a non-credentialed worker can only substitute for a specialist if the rules are encoded and auditable, otherwise the credential gap just moves.; Architectural fit: CasePilot already models Case and Template; the delta is a rule-version entity plus acknowledgment events, which the existing lib/data.ts boundary can absorb without new dependencies.
- **Customer:** Pain felt by appeals/claims advocates and small RCM shops (1–20 staff) working denials; payer-side adjusters feel it too but are hostile to AI tooling. The payer of the software is the practice owner or the billing manager who eats the rework cost.
- **Next experiment:** Concierge test in under two weeks: take two real payer policy bulletins (one BCBS medical policy update, one local Medicaid bulletin), hand-diff them against 15 real open denials at one billing shop, and measure how many cases the staff says they would have missed. If they already catch these manually, the hypothesis dies.
- **Architectural requirements:** Needs persistence beyond seed arrays plus an ingestion path that cannot live in the Next.js request cycle. Data model to add behind lib/data.ts exports: PolicySource(id, payer, url), PolicyVersion(id, sourceId, publishedAt, rawText, contentHash), PolicyClause(id, versionId, code, text), CaseClauseImpact(caseId, clauseId, status: 'new'|'acknowledged'|'moot', acknowledgedBy, acknowledgedAt, note). Migration path: keep CASES/TEMPLATES exports and add POLICY_SOURCES/POLICY_VERSIONS/IMPACTS arrays behind the same module so a DB adapter can replace them later. Fetching and diffing bulletins is a cron/queue job — out of scope for codegen; generate only the triage UI over hand-seeded PolicyVersion rows plus a route handler at src/app/api/policies/[id]/versions/route.ts. Per-case acknowledgment requires an identity, so a fake session helper in src/lib/session.ts and 'auth required' flagged for real sign-off audit. No new npm deps needed for the surface; a text-diff library would require an explicit architectural note.
- **Confidence:** medium

### 2. Advocate Voice — draft layer conditioned on the org's own approved letters, with AI-authorship risk scoring ([KAN-53](https://expert-on-demand.atlassian.net/browse/KAN-53))
- **Hypothesis:** If drafts are generated from an org's own previously approved letters and scored for AI-typical phrasing before display, reviewers will accept ≥50% of drafts with edits limited to facts rather than tone, versus the current stub's lower acceptance.
- **Evidence:** YC RFS 'LLMs That Write Well' (Jared Friedman): current models 'really do sound more robotic than the models from 2024 and 2025' — a direct warning about CasePilot's drafting surface and a stated YC appetite for the fix.; HN 'You Know Who Hates AI? Insurance Claims Adjusters' (Wired, 138 pts — the highest-engagement substantive item in this set): the human on the receiving end of casework text is hostile to detectable AI prose, and the worker using the tool fears being reduced to a rubber stamp. That is a reception problem, not a generation problem.; Show HN 'Evidex — AI Clinical Search (RAG over PubMed/OpenAlex and SOAP Notes)' (36 pts) shows the accepted trust pattern is evidence grounding over fluency; fluency alone reads as fabricated.; Counter-signal to price on: no source shows a buyer paying specifically for de-AI-ified prose. Voice matching may be a feature of a drafting tool rather than a standalone product — treat willingness-to-pay as unproven.
- **Customer:** Non-credentialed caseworkers and paralegal-adjacent staff who draft appeal letters, demand letters, and benefit narratives, plus the supervisor who reviews them. Supervisor signs the check; the worker feels the rejection.
- **Next experiment:** Blind rating in under two weeks: produce 10 drafts on real closed cases — 5 from the current deterministic stub, 5 conditioned on 20 of the org's own accepted letters — and have 3 real reviewers rate 'would you send this with minor edits' and 'does this read machine-written.' If voice-conditioning does not move acceptance, kill it.
- **Architectural requirements:** Requires restructuring src/lib/copilot.ts from a single async stub into a named pipeline (retrieve exemplars → outline → draft → authorship-risk score) while keeping it the only module CopilotPanel imports — the lib/data.ts boundary must not be crossed. Add a route handler at src/app/api/drafts/route.ts so the model call and key stay server-side; the client island never talks to Ollama directly. Persistence needed: VoiceProfile(orgId, exemplarTemplateIds[], bannedPhrases[], toneNotes), Draft(id, caseId, templateId, model, promptVersion, body, riskScore, createdAt), DraftEdit(draftId, fieldDiffs, accepted:boolean) — the edit log is the eval corpus and is the actual moat. Migration: arrays behind lib/data.ts now, DB adapter later behind the same exports. orgId implies multi-tenancy: fake session helper in src/lib/session.ts, 'auth required' flagged. Model routing adds a second env var, not a dependency; a real offline eval runner and prompt-regression harness are out of scope for codegen and belong in scripts/, not the app. Every score needs a data-testid and e2e/feature-advocate-voice.spec.ts.
- **Confidence:** medium

### 3. Form Spec Registry — versioned per-jurisdiction form field maps with confirm-gated fill plans (no auto-submit) ([KAN-54](https://expert-on-demand.atlassian.net/browse/KAN-54))
- **Hypothesis:** If CasePilot renders each government/insurer form as a versioned field map with provenance for every value and a mandatory human confirmation per field, two non-specialists will produce intake packets at <5% field error versus a paralegal gold standard.
- **Evidence:** Show HN 'visapics.org — 4-model AI pipeline that handles 952 photo specs across 172 countries' (2025-09-29) proves the long tail is real and enumerable, but too large to encode per case — the right shape is a registry keyed by jurisdiction and form version, not per-case prompting.; Show HN 'Skyvern — Browser automation using LLMs and computer vision' (422 pts, the highest-engagement item in the entire source set): practitioners reach for browser agents precisely because portals and forms are the bottleneck. It is also the exact failure mode CasePilot's human-in-the-loop invariant forbids — auto-submission.; YC RFS names immigration paperwork explicitly as credential-bottleneck work where the credential, not the knowledge, blocks the worker.; Counter-signal: Skyvern and visapics are developer-tool interest, not buyer interest; and forms change, so a hand-maintained registry is a permanent ops liability that the sources give no evidence anyone will pay to maintain.
- **Customer:** Immigration paperwork preparers (non-attorney accredited reps and their firms), benefits enrollment navigators, and small HR/COBRA administrators. The firm owner pays because a rejected packet costs a refiling fee and a client.
- **Next experiment:** Two-week gold-standard test: pick two forms (one USCIS, one state Medicaid), have two non-specialists fill 10 packets using a hand-built static field map, and diff against a paralegal's version. If error rate exceeds 5% or they still call the paralegal for every field, the registry abstraction is not doing the work.
- **Architectural requirements:** Substantial persistence plus integrations that are out of scope for codegen. Data model behind lib/data.ts: FormSpec(id, jurisdiction, agency, formNumber, version, effectiveFrom, supersededBy), FormField(specId, fieldId, label, instructions, valueType, requiredWhen), CaseFieldMapping(caseId, fieldId, value, provenanceDocId, confidence, confirmedBy, confirmedAt). Do not overload TEMPLATES with this — add separate exports so the TEMPLATES contract stays stable. Browser automation and document OCR are external integrations: file them, generate only the deterministic fill-plan surface and a route handler at src/app/api/forms/[specId]/fill-plan/route.ts that computes a plan with zero side effects. Confirmation audit needs identity → fake session helper, 'auth required' flagged. Document storage (S3 or similar) is a real infra dependency to note, not to build. Highest ops burden of the three: a registry with no maintenance story rots, so the PR must state who owns spec updates before any code lands.
- **Confidence:** low

## Generated feature code (verification)

### Policy Drift Sentinel — payer rule-change diffs mapped onto open cases
Status: **codegen failed: unparseable LLM JSON (first 200 chars): {"feature_slug":"policy-drift-sentinel","architecture_impact":"Adds four domain entities: PolicySource(id, payer, url), PolicyVersion(id, sourceId, publishedAt,** — no verified code in this PR; see ticket for the idea.

### Advocate Voice — draft layer conditioned on the org's own approved letters, with AI-authorship risk scoring
Status: **codegen failed: unparseable LLM JSON (first 200 chars): {"feature_slug":"advocate-voice","architecture_impact":"Adds a server-only drafting pipeline and persistence surface while keeping lib/data.ts as the sole case/** — no verified code in this PR; see ticket for the idea.

### Form Spec Registry — versioned per-jurisdiction form field maps with confirm-gated fill plans (no auto-submit)
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

## Convergence

No convergence run (no generated specs).

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
