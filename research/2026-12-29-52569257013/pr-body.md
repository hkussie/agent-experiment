# Market scan — 2026-12-29


Run by the research + codegen agent. Sources consulted:

| Source | Result |
|---|---|
| YC Requests for Startups | — |
| HN: AI benefits administration | 2 hits |
| HN: insurance claims AI | 5 hits |
| HN: medical billing automation | 3 hits |
| HN: immigration paperwork AI | 3 hits |
| HN: AI copilot for caseworkers | 0 hits |

## Ideas

### 1. Rule-Pin Guard: every copilot assertion bound to a versioned policy rule, with provenance tier ([KAN-75](https://expert-on-demand.atlassian.net/browse/KAN-75))
- **Hypothesis:** If each copilot draft carries pinned rule-version IDs and a provenance tag per assertion (deterministic / retrieved / inferred), non-credentialed caseworkers will catch superseded-rule errors before submission at least 3x more often than with the current unpinned free-text draft.
- **Evidence:** HN: 'Spec-driven AI development for insurance claims rule changes [video]' — practitioners frame rule churn as a spec/versioning problem, not a prompting problem; HN: 'BCBS blames AI as nearly $1B in questionable hospital charges appear' — disputes now turn on whether a cited policy actually supports the billed charge, i.e. on citation-to-rule-version fidelity; HN: 'You Know Who Hates AI? Insurance Claims Adjusters' (138 pts) — adjusters reject output they cannot audit; pinning plus per-line provenance is the missing audit affordance; YC RFS '$15-an-Hour Expert': the credential bottleneck in insurance claims is knowing which rule governs at what effective date — exactly what a versioned registry externalizes for a non-credentialed worker; No HN thread at all for 'AI copilot for caseworkers' — treat as whitespace, not validation; demand is unproven outside the RFS thesis
- **Customer:** The uncredentialed claims/billing specialist feels the pain (rework after a stale-rule rejection); the payer, RCM vendor, or benefits-admin BPO pays per seat, because clawbacks and appeal labor are their P&L line.
- **Next experiment:** Hand-encode a 40-rule registry slice (one state Medicaid manual + one commercial payer medical policy) and replay it against 15 existing mock cases. Give 3 working caseworkers two versions of the same drafts — pinned+provenance vs. current CopilotPanel output — and have them mark each sentence supported/stale/inferred. Invalidate if the pinned condition does not produce >=3x stale-rule catches or if reviewers cannot explain provenance tags unaided.
- **Architectural requirements:** New persisted entities behind src/lib/data.ts (same module boundary, arrays swapped for an adapter later): RuleSource{id,payer,jurisdiction,effectiveFrom,effectiveTo}, RuleVersion{id,sourceId,version,text,supersedesId}, Assertion{id,caseId,draftId,text,provenance:'deterministic'|'retrieved'|'inference',ruleVersionId?}. lib/copilot.ts changes contract from string -> {text, assertions: Assertion[]}; CopilotPanel renders per-assertion badges (data-testid per assertion). New route handlers GET /api/cases/[id]/assertions and POST /api/rules/reindex (manual upload only). Real bulletin ingestion (PDF/HTML fetch + parse + diff) needs a scheduled job/queue — out of codegen scope; ship the manual registry upload surface. Multi-tenant rule sets require auth: fake session helper in src/lib/session.ts now, 'auth required' flagged. Copilot still must not import lib/data.ts; it receives rule versions as an argument.
- **Confidence:** medium

### 2. Spec Matrix Compiler: one declarative (jurisdiction x form x field) table drives checklist, extraction, and deterministic validation ([KAN-76](https://expert-on-demand.atlassian.net/browse/KAN-76))
- **Hypothesis:** Replacing free-text templates with a typed field-spec matrix will raise first-attempt submission acceptance for non-credentialed workers from under 30% to at least 60% on a 10-case sample, because most rejections are format/evidence errors that a validator catches without an LLM.
- **Evidence:** HN: '4-model AI pipeline that handles 952 photo specs across 172 countries' (visapics) — the requirements space is large, tabular, and per-jurisdiction; that is a data-modeling problem, and it took four models to cover it, so deterministic rules must carry the load where they can; YC RFS names immigration paperwork, benefits, and medical billing as credential-bottleneck domains where the bottleneck is procedural knowledge, not judgment; HN medical billing: CureMD pathology billing and Evidex — domain tools win by encoding the domain, not by writing better prose; CasePilot already has a Template type in src/lib/types.ts, but it is untyped free text, so nothing can be validated against it today
- **Customer:** Immigration paralegals/notarios and benefits enrollment specialists without credentials; the small-firm owner pays because a rejected packet costs a full filing cycle and a client relationship.
- **Next experiment:** Encode 3 real forms (I-864, CMS-1500, one state SNAP recertification) as FieldSpec rows, generate packets for 10 mock cases against the existing /templates and /cases/[id] surfaces, and pay a paralegal and a billing manager for binary accept/reject per packet. Invalidate if fewer than 3 of 5 pass per reviewer without manual field fixes, or if reviewers say the checklist itself is not the failure point.
- **Architectural requirements:** TEMPLATES in src/lib/data.ts is retyped (export name preserved so existing pages still compile): FormSpec{id,authority,version}, FieldSpec{id,formId,key,label,format:'date'|'currency'|'enum'|'text'|'file',enumValues?,validationRegex?,requiredEvidence:EvidenceSpec[]}, CaseDocument{caseId,formId,documentId,filledFields:Record<fieldKey,{value,sourceAssertionId?}>}, ValidationResult{caseId,formId,pass,failures:FieldFailure[]}. Deterministic validator lives in src/lib/validation.ts and is invoked from the server component and from POST /api/cases/[id]/validate — never in the client. Copilot only proposes field values and must attach a source assertion; a field without a source renders as 'needs evidence', enforcing the human-in-the-loop invariant. No queue, no external integration. Persistence writes go through lib/data.ts now; migration path is the same adapter swap (Postgres tables mirroring FormSpec/FieldSpec/CaseDocument).
- **Confidence:** high

### 3. Approval-Gated Filing Runner: per-field human sign-off, then a queued browser-automation submission that returns a captured receipt ([KAN-77](https://expert-on-demand.atlassian.net/browse/KAN-77))
- **Hypothesis:** Workers will only let software touch a payer or agency portal if it (a) requires field-by-field approval and (b) returns a machine-readable confirmation receipt; without receipts, adoption stays near zero no matter how accurate the draft is.
- **Evidence:** HN: 'Skyvern – Browser automation using LLMs and computer vision' (422 pts) — the execution layer is now commodity, so the defensible artifact is the approval contract plus the receipt, not the automation itself; HN: 'US cyber insurance claims hit record after surge in AI-powered attacks' — a tool holding portal credentials becomes an attack surface and the security objection will dominate procurement; HN: 'You Know Who Hates AI? Insurance Claims Adjusters' — resentment targets unaccountable automation; a pre-execution gate is the mitigation, and it also happens to be the existing CasePilot invariant; Architectural invariant #1 (drafts are proposals, nothing is auto-submitted) is the product wedge here, not a constraint to work around
- **Customer:** RCM/billing BPO ops leads and solo immigration practitioners who burn hours re-keying portals that expose no API; they pay per submission or per seat, and they are the ones who eat rework when a portal silently rejects.
- **Next experiment:** Do not build the runner. Wizard-of-Oz: take 10 completed cases, have a human follow the copilot-generated step list into one real payer portal, and measure minutes-to-submit plus the percentage of portal fields that diverge from our spec. Run a written ToS/robots check on that one portal first and abandon if prohibited. Invalidate if field divergence exceeds 25% or median submit time does not drop by half.
- **Architectural requirements:** Substantial and mostly out of codegen scope. Data model: Submission{id,caseId,portalId,status:'draft'|'approved'|'running'|'confirmed'|'failed',approvals:Approval{fieldKey,userId,at}[],receiptArtifactId,attempts}, plus an append-only AuditEvent table. Requires (a) real auth plus a secrets vault with envelope encryption for portal credentials — credentials must never enter lib/data.ts or the client bundle, so flag 'auth required' and ship only a fake session helper; (b) a durable job queue and a long-lived worker outside Next.js (Vercel cron cannot hold multi-minute browser sessions) — flag as queue-required, do not generate; (c) object storage (Vercel Blob/S3) for receipts and screenshots; (d) an egress-boundary review because the automation calls a third party. Generate only the surface now: /cases/[id]/submit review screen with per-field approval checkboxes (data-testid each), POST /api/submissions creating a 'draft' row, GET /api/submissions/[id] polling a status timeline, and an e2e/feature-filing-approval.spec.ts asserting nothing leaves 'draft' without every approval recorded. No client component may invoke the automation.
- **Confidence:** low

## Generated feature code (verification)

### Rule-Pin Guard: every copilot assertion bound to a versioned policy rule, with provenance tier
Status: **codegen failed: LLM returned empty content twice** — no verified code in this PR; see ticket for the idea.

### Spec Matrix Compiler: one declarative (jurisdiction x form x field) table drives checklist, extraction, and deterministic validation
- **Feature files:** `src/lib/formSpec.ts`, `src/lib/validation.ts`, `src/app/cases/[id]/packet/page.tsx`
- **Test specs:** `e2e/feature-spec-matrix-compiler.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ✅ all generated specs pass
- **Architecture impact:** TEMPLATES in src/lib/data.ts is retyped (export name preserved so existing pages still compile): FormSpec{id,authority,version}, FieldSpec{id,formId,key,label,format:'date'|'currency'|'enum'|'text'|'file',enumValues?,validationRegex?,requiredEvidence:EvidenceSpec[]}, CaseDocument{caseId,formId,documentId,filledFields:Record<fieldKey,{value,sourceAssertionId?}>}, ValidationResult{caseId,formId,pass,failures:FieldFailure[]}. Deterministic validator lives in src/lib/validation.ts and is invoked from the server component and from POST /api/cases/[id]/validate — never in the client. Copilot only proposes field values and must attach a source assertion; a field without a source renders as 'needs evidence', enforcing the human-in-the-loop invariant. No queue, no external integration. Persistence writes go through lib/data.ts now; migration path is the same adapter swap (Postgres tables mirroring FormSpec/FieldSpec/CaseDocument).

### Approval-Gated Filing Runner: per-field human sign-off, then a queued browser-automation submission that returns a captured receipt
- **Feature files:** `src/lib/submissions.ts`, `src/app/api/submissions/route.ts`, `src/app/cases/[id]/submit/page.tsx`
- **Test specs:** `e2e/feature-filing-approval-gate.spec.ts`
- **Build:** ✅ passes (`next build`)
- **E2E:** ✅ all generated specs pass
- **Architecture impact:** Substantial and mostly out of codegen scope. Data model: Submission{id,caseId,portalId,status:'draft'|'approved'|'running'|'confirmed'|'failed',approvals:Approval{fieldKey,userId,at}[],receiptArtifactId,attempts}, plus an append-only AuditEvent table. Requires (a) real auth plus a secrets vault with envelope encryption for portal credentials — credentials must never enter lib/data.ts or the client bundle, so flag 'auth required' and ship only a fake session helper; (b) a durable job queue and a long-lived worker outside Next.js (Vercel cron cannot hold multi-minute browser sessions) — flag as queue-required, do not generate; (c) object storage (Vercel Blob/S3) for receipts and screenshots; (d) an egress-boundary review because the automation calls a third party. Generate only the surface now: /cases/[id]/submit review screen with per-field approval checkboxes (data-testid each), POST /api/submissions creating a 'draft' row, GET /api/submissions/[id] polling a status timeline, and an e2e/feature-filing-approval.spec.ts asserting nothing leaves 'draft' without every approval recorded. No client component may invoke the automation.

## Convergence

Final full-suite run over every generated feature spec: **✅ all green**.

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*


## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the `feature-e2e-artifacts` artifact.
- Generated code landed only under `src/` and `e2e/` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
