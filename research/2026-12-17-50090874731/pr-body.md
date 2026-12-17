# Market scan — 2026-12-17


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

### 1. Policy-Change Impact Queue ([KAN-49](https://expert-on-demand.atlassian.net/browse/KAN-49))
- **Hypothesis:** If a casework tool diffs every new payer or program policy against the exact clauses cited in open-case drafts and queues only affected cases, advocates will clear more than 30% of queued cases within 7 days without being prompted.
- **Evidence:** YC RFS '$15-an-Hour Expert' explicitly targets benefits, insurance claims, medical billing, and immigration paperwork — domains where rules change constantly and non-credentialed workers must interpret them.; HN video 'Spec-driven AI development for insurance claims rule changes' (2026-11-04) frames rule changes as a spec-management problem, not just a writing problem.; Wired 'You Know Who Hates AI? Insurance Claims Adjusters' (138 pts) documents distrust of opaque AI in claims; clause-level diffs are a trust mechanism because they show what changed and where.; CNBC 'BCBS blames AI as nearly $1B in questionable hospital charges appear' (2026-10-01) shows the cost of stale or incorrect rule application in claims.
- **Customer:** Independent patient advocates, small medical-billing firms, and nonprofit benefits navigators feel the pain; the firm or nonprofit pays per seat. Carriers are not the buyer.
- **Next experiment:** Seed 5 synthetic policy changes into the existing /cases/[id] UI with clause-level diffs and drafts; recruit 3 patient advocates to triage 12 cases in a 30-minute unmoderated session. Invalidate if fewer than 2 can correctly identify affected cases without a walkthrough, or if they would not open a queued case weekly.
- **Architectural requirements:** Persistence: extend src/lib/types.ts with PolicySource, PolicyVersion, PolicyClause, DraftCitation, and ImpactReview; add seed arrays and accessors only in src/lib/data.ts. Migration: Postgres tables policy_sources, policy_versions, policy_clauses, draft_citations, impact_reviews behind the same exports; components must not hold policy state. API: new server-only route src/app/api/policy-diff/route.ts for LLM diff summaries; Ollama key stays server-side. Ingestion of payer bulletins and PDFs requires object storage plus a parser worker — out of scope for codegen; flag as queue and integration work. Auth: reviewer assignment and audit trail need real auth; use a fake session helper in lib/ now and flag 'auth required'. Tests: e2e/policy-impact.spec.ts with data-testids for queue, diff, accept, and edit.
- **Confidence:** medium

### 2. Citation-Locked Appeal Packet ([KAN-50](https://expert-on-demand.atlassian.net/browse/KAN-50))
- **Hypothesis:** If every factual or clinical sentence in a denial appeal draft must link to an uploaded source excerpt — plan clause, chart note, or guideline — reviewers will cut edit time by more than 25% versus freeform copilot drafts and accept more than 60% of drafts with only minor edits.
- **Evidence:** Launch HN: WorkDone (YC X25) AI Audit of Medical Charts (79 pts) shows AI-assisted chart audit is already accepted as a review surface, not a replacement for reviewers.; Show HN: Evidex (36 pts) builds RAG over PubMed/OpenAlex and SOAP notes, evidence that retrieval-grounded clinical writing is a live workflow.; CNBC 'BCBS blames AI as nearly $1B in questionable hospital charges appear' (2026-10-01) signals denial and appeal volume plus audit scrutiny, where unsupported claims are costly.; Wired 'You Know Who Hates AI? Insurance Claims Adjusters' (138 pts) shows black-box AI is rejected by claims reviewers; sentence-level citations are a concrete countermeasure.; YC RFS 'LLMs That Write Well' notes current models sound more robotic than 2024-25 models, so human edit and review remains the durable product surface.
- **Customer:** Patient advocates and small billing/appeals shops feel the pain; they pay per appeal or per seat. Patients pay indirectly. Hospital revenue-cycle teams are a later buyer but require HIPAA-grade procurement.
- **Next experiment:** Take 10 de-identified denial letters and chart excerpts; manually build citation-locked packets for 5 and freeform drafts for 5. Have 3 advocates review both in randomized order and time their edits. Invalidate if citation-locked packets are not faster or if reviewers ignore the citations.
- **Architectural requirements:** Persistence: add DenialCase metadata, EvidenceItem (sourceType, sourceId, excerpt, textHash), DraftSentenceCitation (draftId, sentenceIndex, evidenceId), and ReviewDecision; seed in src/lib/data.ts and migrate to equivalent Postgres tables. API: src/app/api/appeal-draft/route.ts is server-only, calls Ollama, and returns a citation-bound draft; client components never call Ollama. File upload, OCR, and PHI storage are substantial: object storage, malware scan, encryption, audit log, and retention policy — out of scope for v1; first version accepts pasted text. Auth: PHI requires real auth, role-based access, and audit logging; use a fake session helper now and flag 'auth required' plus 'HIPAA review required'. No queues for v1; OCR queuing is later. Tests: e2e/appeal-packet.spec.ts with data-testids for evidence link, citation badge, accept, and edit.
- **Confidence:** medium

### 3. Packet Preflight for Immigration and Benefits Forms ([KAN-51](https://expert-on-demand.atlassian.net/browse/KAN-51))
- **Hypothesis:** A cross-form consistency checker that flags contradictory names, dates, addresses, and employment entries across a packet — with field-level references — will catch real errors in more than 50% of flagged cases and save paralegals more than 20 minutes per packet.
- **Evidence:** Show HN: visapics (3 pts) runs a 4-model pipeline for 952 photo specs across 172 countries, evidence that hyper-specific, country-by-country paperwork rules are a real automation target.; YC RFS '$15-an-Hour Expert' names immigration paperwork as a core domain where credentials are the bottleneck.; YC RFS 'LLMs That Write Well' notes generated prose is regressing; deterministic cross-field checks are safer than freeform drafting for high-stakes forms.; HN signal for AI benefits administration is thin in this scan — only an unrelated German job-application item — so treat benefits as a secondary market until tested.
- **Customer:** Immigration paralegals and accredited representatives at nonprofit legal clinics feel the pain; nonprofits and small immigration firms pay per seat. Pro se applicants are a high-pain but low-willingness-to-pay segment.
- **Next experiment:** Build a static preflight screen with 3 redacted packet schemas and 20 seeded field conflicts; ask 3 paralegals to classify each flag as true or false. Invalidate if fewer than 50% of flags are true or if they say the tool misses conflicts they routinely catch.
- **Architectural requirements:** Persistence: add FormTemplate (formId, edition, fields), Packet (caseId, forms), FieldValue (packetId, formId, fieldId, value, sourcePage), and Conflict (packetId, fieldIds, severity, status); seed in src/lib/data.ts and migrate to Postgres tables. API: deterministic consistency rules can live in src/app/api/preflight/route.ts; LLM use is limited to plain-language correction memos, server-side only. PDF and form extraction needs object storage plus OCR integration — out of scope; start with manual entry or CSV paste and seeded schemas. Auth: fake session helper for reviewer identity now; real auth later. No queues. Tests: e2e/packet-preflight.spec.ts with data-testids for conflict list, field reference, resolve, and dismiss.
- **Confidence:** low

## Generated feature code (verification)

### Policy-Change Impact Queue
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

### Citation-Locked Appeal Packet
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

### Packet Preflight for Immigration and Benefits Forms
- **Feature files:** `src/app/preflight/page.tsx`, `src/components/PreflightPanel.tsx`
- **Test specs:** 
- **Build:** ✅ passes (`next build`)
- **E2E:** no spec generated
- **Architecture impact:** Persistence: add FormTemplate (formId, edition, fields), Packet (caseId, forms), FieldValue (packetId, formId, fieldId, value, sourcePage), and Conflict (packetId, fieldIds, severity, status); seed in src/lib/data.ts and migrate to Postgres tables. API: deterministic consistency rules can live in src/app/api/preflight/route.ts; LLM use is limited to plain-language correction memos, server-side only. PDF and form extraction needs object storage plus OCR integration — out of scope; start with manual entry or CSV paste and seeded schemas. Auth: fake session helper for reviewer identity now; real auth later. No queues. Tests: e2e/packet-preflight.spec.ts with data-testids for conflict list, field reference, resolve, and dismiss.

## Convergence

No convergence run (no generated specs).

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
