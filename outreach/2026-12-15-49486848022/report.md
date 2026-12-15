# Outreach pipeline — 2026-12-15


Prepared by the outreach agent. **Nothing has been sent** — drafts below are for human review.

| Prospect | Type | Region | Priority | Contact channel |
|---|---|---|---|---|
| County human services / eligibility office (archetype — mid-size county, SNAP/Medicaid/child care eligibility) | benefits | US-wide (target: counties of 200k–1M residents) | high | County government directory listing for the Human Services / Social Services department — public main administrative line or the department's web 'Contact Us' / program inquiry form. No individual staff contacts. |
| Federally Qualified Health Center / community health center (archetype — 3–10 site FQHC with in-house enrollment and billing staff) | medical_billing | US-wide (target: FQHCs in Medicaid-expansion states) | high | Health center's public 'Contact Us' form or main administrative line; alternatively the state/regional Primary Care Association member directory, which lists public organizational contacts. No individual staff contacts. |
| Immigration legal services nonprofit with a DOJ-accredited representative program (archetype) | immigration | US-wide (target: high-volume metro areas and border-adjacent regions) | high | Organization's public intake/contact form or main office line listed in public directories (e.g., EOIR recognized-organization lists, state immigration legal services directories). No named staff. |
| Independent RCM / medical billing company serving small practices (archetype — 10–50 FTE shop) | medical_billing | US-wide | medium | Company's public website contact form or published main office line; industry directories (HBMA-type member listings, local chamber directories) for organizational contacts only. |
| State or regional benefits enrollment navigator program (archetype — nonprofit administering SNAP/Medicaid enrollment assistance under contract) | benefits | US-wide (target: states with navigator or enrollment-assistance grant programs) | medium | Program's public contact form or published administrative line, or the state agency page that lists enrollment-assistance grantees. Organizational contacts only. |
| Refugee resettlement affiliate office (archetype — local affiliate of a national resettlement agency) | mixed | US-wide (target: cities with active resettlement offices) | medium | Local affiliate's public office line or contact form, or the national agency's public 'find an office' directory. Organizational contacts only. |
| Statewide legal aid hotline / legal services program (archetype — LSC-funded or state-funded intake hotline) | benefits | US-wide (target: statewide hotlines with centralized intake) | medium | Program's public intake line or website contact form; state legal services directory listings for the administrative office. Organizational contacts only. |
| Policyholder advocacy / public adjuster firm (archetype — small independent firm handling property and health claim disputes) | insurance | US-wide | low | Firm's published website contact form or main office line; state licensing/regulatory directory listing for public adjusters. Organizational contacts only. |

## Why they fit

### County human services / eligibility office (archetype — mid-size county, SNAP/Medicaid/child care eligibility)
Core thesis fit: eligibility casework is rules-heavy, form-heavy, and staffed overwhelmingly by non-credentialed workers who learn on the job, so an AI assistant that drafts redetermination packets, notices, and appeal responses turns a $15/hr worker into something close to a trained eligibility specialist's output. Signal grounding is thin this week — the only benefits-adjacent item was an old Ask HN thread on taxpayer-funded open source in government, which at least points to public-sector appetite for low-cost tooling — so this rationale is thesis-driven, not signal-driven. Practical hook: counties are absorbing redetermination backlogs with flat headcount, and pilots can be scoped to one unit without procurement of a full case-management replacement.

**Suggested 2-week trial:** Week 1: pick one eligibility unit and one case type (e.g., SNAP redetermination); shadow 3–5 workers for half a day to capture current packet workflow; configure the tool on de-identified sample cases; train 3–5 workers in a 45-minute session. Week 2: live use on 25–50 real cases with worker sign-off on every output; daily 15-minute check-in; log time-per-packet, error/rework rate, and worker-reported confidence. Success metric: ≥30% reduction in median minutes per completed packet with no increase in returned-for-missing-information rate, and ≥3 of 5 workers saying they'd keep using it.

### Federally Qualified Health Center / community health center (archetype — 3–10 site FQHC with in-house enrollment and billing staff)
Community health centers pair benefits enrollment (Medicaid, sliding-fee) with a small billing/RCM function and rarely have engineering capacity — the HN signal this week, a nonprofit medical platform asking whether it's realistic to find volunteer developers, is a direct read on that constraint: these organizations cannot build tooling themselves, so they buy or pilot. CasePilot fits the non-credentialed front-line worker they actually employ: patient navigators and billing associates doing prior authorization packets, sliding-fee documentation, and claim-denial first passes. Signal volume is low, so treat this as a structured bet rather than a validated demand read.

**Suggested 2-week trial:** Week 1: select one workflow (prior authorization OR sliding-fee/enrollment documentation); review 10 de-identified historical cases with the operations lead; configure templates and payer-specific rules; train 2–4 staff. Week 2: run 15–30 live cases with mandatory human review before submission; track turnaround and rework. Success metric: ≥25% reduction in staff minutes per completed packet and no increase in payer rejections on the piloted case type; secondary: staff report the tool is usable without IT involvement.

### Immigration legal services nonprofit with a DOJ-accredited representative program (archetype)
Best structural fit in the portfolio: DOJ-accredited representatives are by definition non-attorney caseworkers doing expert-level immigration paperwork under supervision — exactly the worker the product is built for. Caseloads are dominated by repetitive form assembly (asylum, work authorization, TPS, EOIR filings) plus declaration drafting and evidence indexing. Signal grounding is weak: this week's immigration items were policy-churn and visa trivia, but that churn is itself the argument — when rules shift, small legal-services teams have no capacity to retrain and re-template, which is what an AI drafting layer absorbs.

**Suggested 2-week trial:** Week 1: pick one high-volume case type (e.g., work authorization renewals or asylum declaration drafting); review 10 closed cases with the supervising attorney to set quality bars; configure templates; train 2–3 accredited representatives/caseworkers. Week 2: 10–25 live matters with attorney review before filing; log drafting time and reviewer edit rate. Success metric: ≥30% reduction in caseworker drafting time with attorney-edit rate under 20% of substantive text, and zero filings made without human sign-off.

### Independent RCM / medical billing company serving small practices (archetype — 10–50 FTE shop)
The medical-billing signal channel returned nothing this week, which I read as whitespace rather than absence of need: independent RCM shops are the purest volume business for a $15/hr-plus-AI model, since their margin is literally the gap between biller productivity and payer denial behavior. Denial appeals, records requests, and payer-specific narrative drafting are rule-bound and templatable — good ground for an AI drafting layer with human review. Because there is no signal support, this is a medium priority: strong thesis fit, unvalidated demand.

**Suggested 2-week trial:** Week 1: pick one payer and one denial category (e.g., medical necessity or timely-filing); pull 20 historical denials and the letters actually sent as a quality baseline; configure payer rules and templates; train 2–3 billers. Week 2: work 30–60 live denials through the tool with biller review before submission. Success metric: ≥40% increase in appeals worked per biller per day with overturn rate at or above the pre-pilot baseline for that payer, and zero appeals submitted without biller approval.

### State or regional benefits enrollment navigator program (archetype — nonprofit administering SNAP/Medicaid enrollment assistance under contract)
Navigator programs sit between the county office and the applicant: staff are non-credentialed, turnover is high, and the deliverable is document-heavy (applications, verifications, renewals, reconsideration requests). A drafting and document-checklist assistant shortens the ramp for new navigators, which is the product's core promise. Signal support this week is essentially nil beyond the old open-source-in-government thread, so this is a thesis bet; the qualifier is that these programs are grant-funded and procurement-averse, so a free pilot with a clean metric is the only realistic entry.

**Suggested 2-week trial:** Week 1: select one program and 3–5 navigators including at least one recent hire; baseline time-to-complete-application and resubmission rate from existing records; configure intake templates. Week 2: live use on real applications with navigator sign-off; track completion time, missing-document returns, and new-hire questions escalated to supervisors. Success metric: ≥25% reduction in time-to-first-complete-application for new hires and a drop in returned-for-missing-information rate; secondary: supervisor-reported reduction in repeat questions.

### Refugee resettlement affiliate office (archetype — local affiliate of a national resettlement agency)
Resettlement caseworkers juggle benefits enrollment, employment authorization, medical billing navigation (refugee medical assistance claims), and travel/immigration document packets — a genuine 'mixed' case type where a general-purpose expert-drafting layer beats any single-purpose tool. Staff are non-credentialed and caseloads spike on arrival cohorts, so elasticity matters more than depth. No supporting signal this week; rationale is entirely archetype-based, which caps priority at medium.

**Suggested 2-week trial:** Week 1: map the office's actual packet types and pick the two highest-volume; baseline completion time and correction rate from case files; configure both templates; train 3–4 caseworkers. Week 2: live use across 20–40 packets with caseworker sign-off. Success metric: ≥25% reduction in average packet completion time across the two packet types and fewer internal corrections per packet; secondary: new/seasonal staff reach independent packet completion within one week.

### Statewide legal aid hotline / legal services program (archetype — LSC-funded or state-funded intake hotline)
Centralized intake is a triage problem: screen for eligibility, capture facts, route to the right practice area, generate client letters. That is structured, rules-based drafting work done by non-attorney intake staff and paralegals — a clean fit for a reviewed-draft AI layer, and a natural adjacent entry point to the benefits work. Signals this week were empty on this front, so priority is medium-low; the compensating factor is that legal aid has an established pilot culture and published program contacts, making outreach low-friction.

**Suggested 2-week trial:** Week 1: select one practice area in intake; audit 15 recent intake records for a quality baseline; configure screening and letter templates; train 2–4 intake staff. Week 2: live use on 30–50 intakes with supervisor review. Success metric: ≥20% reduction in average intake handle time with no increase in supervisor send-backs, and screening-note completeness at or above baseline.

### Policyholder advocacy / public adjuster firm (archetype — small independent firm handling property and health claim disputes)
Claims advocacy is narrative drafting against a counterparty with a playbook: demand letters, coverage arguments, documentation indexes, and appeal escalation. Small firms have no support staff depth, so a reviewed-draft tool raises output per adjuster. Fit is real but narrower than benefits or immigration — the work is more judgment-heavy and less template-stable — and there is zero supporting signal this week, so this sits at the bottom of the list as a low-priority exploration.

**Suggested 2-week trial:** Week 1: choose one claim category; take 10 closed files as a quality and tone baseline; configure templates and policy-language grounding; train 1–2 adjusters. Week 2: draft 10–20 live letters with adjuster rewrite before send. Success metric: ≥30% reduction in time-to-first-draft with no increase in rewrite rounds and no factual assertions that survive review unverified.

## Draft outreach

### County human services / eligibility office (archetype — mid-size county, SNAP/Medicaid/child care eligibility) — draft

**Subject:** 2-week pilot: AI casework assistant for redetermination backlog

PREP ONLY — a human must review and decide whether to send this; nothing here has been sent.

Hello,

I'm reaching out about a short, low-risk pilot for your eligibility team. CasePilot builds AI-backed web tools that help non-credentialed caseworkers do expert-level paperwork: drafting redetermination packets, assembling verification checklists from scanned documents, and writing first-pass responses to notices and appeals. The worker stays in the loop and signs off on everything; the tool compresses the drafting and document-chasing time.

We're looking for one county unit willing to run a two-week trial on a single caseload, at no cost, with your existing systems untouched. Success would be measured on your terms — for example, median minutes per redetermination packet and the share of packets returned for missing information.

If this is relevant, the best next step is a 20-minute call to scope the caseload. If not, I'd be grateful for a pointer to whoever owns eligibility operations or intake technology.

Thank you for your time.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Federally Qualified Health Center / community health center (archetype — 3–10 site FQHC with in-house enrollment and billing staff) — draft

**Subject:** Pilot idea: AI drafting support for prior auth and enrollment paperwork

PREP ONLY — a human must review and decide whether to send this; nothing here has been sent.

Hello,

I work on CasePilot, a set of AI-backed web tools built for the people who actually do the paperwork at health centers — patient navigators, enrollment staff, and billing associates — rather than for clinicians or software teams. Typical uses: assembling prior authorization packets, drafting sliding-fee and Medicaid enrollment documentation, and producing a first-pass response to denied claims for a human to review and send.

We're offering a no-cost two-week pilot to one health center, scoped to a single workflow so nothing else is disturbed. We'd measure whatever you already track — days-to-auth, denial rate on a specific payer, or minutes per enrollment file.

If someone on your operations or revenue-cycle side would want a 20-minute scoping call, I'd welcome an introduction. If this isn't a fit, no follow-up needed.

Thank you.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Immigration legal services nonprofit with a DOJ-accredited representative program (archetype) — draft

**Subject:** Pilot: AI drafting support for accredited representatives and caseworkers

PREP ONLY — a human must review and decide whether to send this; nothing here has been sent.

Hello,

CasePilot builds AI-backed web tools for the caseworkers and accredited representatives who carry most immigration paperwork — not for attorneys. In practice that means: assembling form packets from client documents, drafting declaration and support-letter first passes, building evidence indexes, and re-templating when a form or policy changes.

Every output is a draft that a qualified person reviews and signs. We're offering a two-week, no-cost pilot scoped to one case type so your team can judge it against real work rather than a demo.

If your supervising attorney or program manager would take a 20-minute call to scope it, I'd be glad to set that up. If the timing is wrong, no follow-up needed.

Thank you for the work you do.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Independent RCM / medical billing company serving small practices (archetype — 10–50 FTE shop) — draft

**Subject:** Two-week pilot: AI first-pass denial appeals for your billing team

PREP ONLY — a human must review and decide whether to send this; nothing here has been sent.

Hello,

CasePilot makes AI-backed drafting tools for billing teams — specifically the work that eats biller hours without needing a certification: first-pass denial appeals, payer-specific reconsideration letters, medical-records request letters, and appeal packet assembly with the right attachments.

Your billers stay in control: every letter is a draft they review, edit, and send. The bet is straightforward — same headcount, more appeals worked per day, and fewer appeals quietly aged out past the filing window.

I'd like to propose a no-cost two-week pilot on one payer and one denial category. We'd measure appeals worked per biller per day and the overturn rate on the piloted category against your current baseline.

If that's worth 20 minutes, I'm happy to scope it. If not, no follow-up needed.

Thank you.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### State or regional benefits enrollment navigator program (archetype — nonprofit administering SNAP/Medicaid enrollment assistance under contract) — draft

**Subject:** Free pilot: shortening the ramp for new enrollment navigators

PREP ONLY — a human must review and decide whether to send this; nothing here has been sent.

Hello,

CasePilot builds AI-backed tools for benefits enrollment staff — the navigators and caseworkers who spend their days turning a client's pile of documents into a complete, correct application.

The tool drafts the application narrative and verification checklist, flags what's missing before submission, and helps draft reconsideration requests. Staff review and sign off on everything; it is a drafting layer, not an auto-filer.

We're offering a no-cost two-week pilot with one team, scoped to one program. The metric we care about most is time-to-first-complete-application for newly hired navigators, because that's usually where programs lose the most capacity.

If a program manager would take a short scoping call, I'd appreciate the connection. If this isn't a fit, no follow-up needed.

Thank you.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Refugee resettlement affiliate office (archetype — local affiliate of a national resettlement agency) — draft

**Subject:** Pilot: one drafting tool across resettlement paperwork, not five systems

PREP ONLY — a human must review and decide whether to send this; nothing here has been sent.

Hello,

Resettlement caseworkers handle an unusually wide paperwork surface — benefits applications, employment authorization, medical assistance claims, and travel document packets — usually across several disconnected systems. CasePilot is a single AI-backed drafting workspace for exactly that: intake-to-packet assembly, document checklists, and first-pass letters, with the caseworker reviewing and signing everything.

The case for a pilot is elasticity: when an arrival cohort lands, new or seasonal staff can produce correct packets sooner instead of learning five sets of rules from scratch.

We're offering a two-week, no-cost pilot with one caseworker team, measured on whatever you already track — time per completed packet or returned-for-correction rate. Would a 20-minute scoping call with your program manager be reasonable? If not, no follow-up needed.

Thank you.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Statewide legal aid hotline / legal services program (archetype — LSC-funded or state-funded intake hotline) — draft

**Subject:** Pilot: AI-assisted intake triage and client letters

PREP ONLY — a human must review and decide whether to send this; nothing here has been sent.

Hello,

CasePilot builds AI-backed drafting tools for the non-attorney side of legal services work: intake screening notes, eligibility summaries, client-facing letters, and document checklists. Intake staff and paralegals stay the decision-makers; the tool produces reviewed drafts and flags what's missing.

We'd like to propose a two-week, no-cost pilot on one slice of intake — for example, one practice area's screening and letter generation — so you can judge accuracy and time savings on real matters rather than a demo.

Success would be defined by your team, but we'd typically look at average intake handle time, completeness of screening notes, and how often a supervisor has to send work back.

If a supervising attorney or intake manager would take a 20-minute call, I'd be glad to arrange it. If this isn't a fit, no follow-up needed.

Thank you.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Policyholder advocacy / public adjuster firm (archetype — small independent firm handling property and health claim disputes) — draft

**Subject:** Two-week pilot: faster first-pass demand letters and coverage arguments

PREP ONLY — a human must review and decide whether to send this; nothing here has been sent.

Hello,

CasePilot builds AI-backed drafting tools for claims advocacy work: first-pass demand letters, coverage-argument drafts grounded in the policy language you provide, documentation indexes, and escalation letters. Your adjusters review and rewrite; nothing goes out unread.

The pitch is throughput on the parts of the file that don't need your judgment — the boilerplate, the chronology, the document inventory.

We're offering a no-cost two-week pilot on one claim category. We'd measure drafting time per letter and rework rounds against your current baseline.

If a 20-minute scoping call is useful, I'm happy to set it up. If not, no follow-up needed.

Thank you.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

---
*Outreach data is stored separately from research output under `outreach/`. Prospect records accumulate via these PRs.*
