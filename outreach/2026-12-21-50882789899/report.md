# Outreach pipeline — 2026-12-21


Prepared by the outreach agent. **Nothing has been sent** — drafts below are for human review.

| Prospect | Type | Region | Priority | Contact channel |
|---|---|---|---|---|
| County human services / public benefits eligibility office (SNAP, Medicaid, TANF intake) | benefits | US-wide (target 1–2 mid-size counties, 200–800 eligibility staff) | high | County agency public main line and general intake/contact form published on the county website (e.g., 'Department of Human Services — Contact Us'); route to the eligibility/operations manager or the county CIO's office. No named individuals. |
| Federally Qualified Health Center (FQHC) / community health center network with in-house billing | mixed | US-wide (target FQHCs with 3+ sites and internal RCM) | high | Health center's public main phone line / 'Contact Us' form, addressed to the Revenue Cycle Manager or Director of Population Health; for multi-site networks, the public administrative office listed on the health center's website or on the HRSA Find a Health Center directory listing. No named individuals. |
| Independent medical billing / RCM service bureau (10–50 staff, multi-specialty client base) | medical_billing | US-wide | high | Company public website contact form or general business line listed on their site or in billing-industry directories (e.g., HBMA member directory, AAPC/AAHAM public listings). Address to the owner/operations director. No named individuals. |
| Nonprofit immigration legal services provider / DOJ-accredited representative program | immigration | US-wide (high-volume providers in TX, CA, NY, FL, IL) | high | Organization's public intake line or 'Get Help / Contact' form; route to the legal director or managing attorney. For a shortlist, use public nonprofit legal services directories (e.g., immigration legal services provider directories published by state bar or nonprofit networks). No named individuals. |
| Community health worker / promotora program (nonprofit or health plan CHW team) | benefits | US-wide (target: Medicaid MCO CHW teams and community nonprofits) | medium | Nonprofit's public main line or volunteer/contact form, or a Medicaid MCO's public community-health/community-investment contact page. Address to the CHW program manager or director of community health. No named individuals. |
| Area Agency on Aging / SHIP benefits counseling program | benefits | US-wide (state-organized AAAs and SHIP grantees) | medium | Area Agency on Aging public main line or 'Contact' page (often routed through a state Association of Area Agencies on Aging or the state SHIP grantee's public directory). Address to the SHIP/benefits counseling program manager. No named individuals. |
| Legal aid society — public benefits and insurance appeals unit | mixed | US-wide (LSC-funded and state-funded legal aid programs) | medium | Program's public intake line or website contact form; for a shortlist use the public legal aid directory (e.g., LSC's public program directory or state bar legal aid listings). Address to the managing attorney of the benefits/health unit. No named individuals. |
| Independent insurance agency / public adjuster practice handling claim documentation | insurance | US-wide (small agencies and adjusting firms, 3–25 staff) | low | Firm's public business line or website contact form; for a shortlist use the state independent insurance agents association's public member directory or the state insurance department's public licensee lookup. Address to the agency principal. No named individuals. |

## Why they fit

### County human services / public benefits eligibility office (SNAP, Medicaid, TANF intake)
Core thesis fit: eligibility workers are non-credentialed subject-matter generalists who spend most of the day cross-referencing policy manuals, income verification documents, and renewal packets — exactly the casework an AI tool can scaffold. Today's strongest (if thin) signal is the HN thread on taxpayer-funded open-source government tooling, which reflects continued public-sector pressure to cut per-case cost without new headcount. County eligibility backlogs from Medicaid redetermination remain the operational pain point, and caseloads are rising while budgets are flat. Caveat: today's signal set is weak and mostly stale (2009 thread), so treat this as thesis-driven rather than signal-driven.

**Suggested 2-week trial:** Week 1: scoping call with eligibility supervisor; pick one case type; load redacted sample documents; 2-hour staff training; shadow 5 live cases. Week 2: 5–10 workers use the tool on live cases with human approval on every output; daily 15-min feedback; collect baseline vs. pilot time-per-case and QA error rate. Success metric: ≥25% reduction in median time-per-case with zero increase in QA exceptions, and ≥70% of participating workers saying they'd keep using it.

### Federally Qualified Health Center (FQHC) / community health center network with in-house billing
FQHCs sit at the intersection of benefits enrollment (they employ enrollment assisters), community health workers, and Medicaid/Medicare billing — so one pilot can validate all three surfaces. The HN post about finding volunteer developers for a non-profit medical platform is a direct tell: safety-net providers want software but cannot staff engineering, which is precisely the gap a no-code, per-seat AI tool fills at $15/hour-equivalent economics. Health centers are also under margin pressure from payer mix and staffing shortages, making them receptive to tools that let existing staff absorb more claims and enrollment work.

**Suggested 2-week trial:** Week 1: 60-min scoping with RCM lead + enrollment supervisor; select one workflow; sign BAA; ingest 20 de-identified examples; train 3–5 staff. Week 2: live use with human approval; track baseline vs. pilot minutes-per-task and denial rework rate. Success metric: ≥30% time reduction on the target task OR ≥10 percentage point improvement in first-pass resolution for the targeted denial category, with zero PHI incidents.

### Independent medical billing / RCM service bureau (10–50 staff, multi-specialty client base)
Small RCM shops are pure margin businesses staffed by non-credentialed billers: every hour spent hunting payer policy, appeal language, or coding guidance is unbilled overhead. A tool that drafts appeal letters and payer-specific follow-ups with citations converts directly into more claims worked per biller per day — the clearest ROI story in the portfolio. Signal note: today's RCM signal bucket returned zero items, so this prospect is ranked on product thesis and unit economics rather than fresh market evidence; prioritize an RCM-focused signal scan next week.

**Suggested 2-week trial:** Week 1: discovery call; pick 2 denial categories; BAA; load 25 de-identified denials + payer policies; train 2–3 billers. Week 2: live drafting with approval gating; measure minutes-per-appeal baseline vs. pilot and edit-rate on drafts. Success metric: ≥40% reduction in drafting time and ≥90% send-ready (light-edit) rate, plus at least 1 identified upsell workflow.

### Nonprofit immigration legal services provider / DOJ-accredited representative program
Immigration casework is document-heavy, form-heavy, and staffed largely by paralegals and DOJ-accredited representatives rather than attorneys — a near-perfect match for 'non-credentialed workers doing expert casework.' The signals here point to volatility: an HN Show post on an AI tracker for executive orders reflects how fast immigration policy shifts, and each shift triggers form revisions, eligibility changes, and client re-screening. Providers need to re-check hundreds of pending cases per policy change. Caveat: the immigration signal set is thin and several items are old or adjacent, so validate demand in the first call.

**Suggested 2-week trial:** Week 1: scoping with legal director; select one form/workflow and one pending policy-change re-screen; de-identification protocol; train 2–3 staff. Week 2: live drafting + one re-screen run against the full active caseload. Success metric: ≥35% time reduction per completed form/draft, and ≥95% recall on the re-screen spot-check (missed-case rate under 5%), with supervising attorney sign-off on a sample of 10 outputs.

### Community health worker / promotora program (nonprofit or health plan CHW team)
CHWs are the definitional non-credentialed expert worker: they navigate benefits, housing, food, and insurance paperwork for clients with no formal case-management credential. The HN search for community health worker software returned only adjacent items (an AI agent review site, a local-LLM question, a nonprofit-medical-platform staffing post) — no direct CHW tooling signal, which itself is informative: the category appears underserved. A $15/hour-equivalent tool that helps a CHW assemble a benefits application, draft a client-facing action plan, and log follow-ups is a plausible wedge with a clear per-worker cost story for MCOs.

**Suggested 2-week trial:** Week 1: scoping with program manager; select workflows; de-identification protocol; train 3–5 CHWs. Week 2: live use with CHW approval gating; track baseline vs. pilot minutes per application and per case note. Success metric: ≥30% time reduction per completed task and ≥80% 'usable with light edits' rating from CHWs, plus a computed hours-returned-per-worker-per-week figure for the scale conversation.

### Area Agency on Aging / SHIP benefits counseling program
SHIP counselors and AAA staff are volunteers and non-credentialed counselors who must reason across Medicare Part A/B/D, Medigap, Medicaid, and LIS/extra-help rules — deep expertise performed by people without professional licensure, which is the product thesis almost verbatim. Seasonality is a lever: Medicare Open Enrollment creates a hard, dated workload spike, so a pilot that shortens plan comparison and documentation time has an immediately visible payoff. Signal note: no direct AAA/SHIP signal today; the government-tooling HN thread is the only adjacent evidence, so this ranks medium.

**Suggested 2-week trial:** Week 1: scoping with SHIP program manager; load current-year regional plan/eligibility materials; train 3–5 counselors; define accuracy check. Week 2: live use in counseling with approval gating; log time-per-session-writeup and plan-comparison time. Success metric: ≥30% time reduction per session write-up/comparison and ≥90% factual accuracy on 15 sampled outputs against official source material, with zero client-facing unapproved outputs.

### Legal aid society — public benefits and insurance appeals unit
Legal aid benefits units handle SNAP/Medicaid/TANF/disability denials and insurance claim disputes with a mix of attorneys, paralegals, and non-attorney advocates — the appeals and hearing-prep work is heavily templated, document-driven, and chronically backlogged. Intake triage and hearing-packet assembly are the natural first workflows. The 'volunteer devs for a non-profit medical platform' thread is a decent proxy for the broader nonprofit capacity constraint: these organizations have more demand than staff and no engineering budget. Signal strength is low today; this is a thesis-driven medium-priority entry.

**Suggested 2-week trial:** Week 1: scoping with managing attorney; pick one appeal type; de-identification and privilege protocol; load templates and rule references; train 2–4 advocates. Week 2: live drafting with mandatory attorney sign-off; time-to-first-draft tracked against the unit's own recent baseline. Success metric: ≥35% reduction in time-to-first-draft and packet assembly, ≥90% of sampled drafts rated usable by attorneys, and a documented privilege/confidentiality review with no exceptions.

### Independent insurance agency / public adjuster practice handling claim documentation
Independent agents and public adjusters do expert claims work without legal credentials: coverage interpretation, claim narratives, proof-of-loss packages, and carrier correspondence. Documentation assembly and coverage-citation drafting are directly automatable, and small firms have no internal tooling budget for custom software. This covers the insurance vertical, which today's signals did not touch at all — so it's included for portfolio coverage and ranked low pending evidence. Watch for agency-association channels (state independent insurance agent associations) as a cheaper distribution route than one-by-one outreach.

**Suggested 2-week trial:** Week 1: discovery call; select one document type; load 15 de-identified samples plus standard policy forms; train 2–3 staff. Week 2: live drafting with principal approval on every output; measure minutes-per-document baseline vs. pilot. Success metric: ≥40% reduction in drafting time and ≥85% light-edit send-ready rate; if met, test a state agents-association channel for cohort expansion.

## Draft outreach

### County human services / public benefits eligibility office (SNAP, Medicaid, TANF intake) — draft

**Subject:** Pilot idea: AI casework assistant for eligibility renewal backlog (2 weeks, no cost)

Hello,

I'm reaching out to the [County] Department of Human Services operations team. We build AI-backed web tools for caseworkers who handle benefits casework — eligibility review, income document cross-checks, renewal packet prep, and policy lookups — designed so staff without specialized credentials can move cases faster with a clear audit trail.

Given the volume of Medicaid redeterminations and renewals, we'd like to propose a short, low-risk pilot:

• 2 weeks, one team (5–10 eligibility workers), one case type (e.g., SNAP renewal document review)
• We handle setup; your staff keep full decision authority — the tool drafts and cites, they approve
• Success metric we'd propose: 25%+ reduction in average time-to-complete a renewal case, with no increase in error/QA findings

If this is worth 20 minutes, I can walk through the workflow and the audit logging. If there's a better person or a procurement/proof-of-concept process we should follow, I'd appreciate a pointer.

This is a prepared outreach draft — a human on our team will review and send it, and any pilot would be governed by a written agreement.

Thank you for your time,
[Name], [Title], CasePilot
[Public contact info]

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Federally Qualified Health Center (FQHC) / community health center network with in-house billing — draft

**Subject:** 2-week pilot: AI assistant for enrollment + claim denial follow-up at [Health Center]

Hello,

We build AI web tools for safety-net care teams — the kind of work that eats staff time but doesn't need a specialist: completing benefits enrollment packets, assembling sliding-fee documentation, and drafting payer denial follow-ups with the right policy citation attached.

We're looking for two or three health centers to run a free 2-week pilot. Here's what it would look like:

• Week 1: pick one workflow (we'd suggest Medicaid/ Marketplace enrollment packets or a single denial type like CO-16/coding edits), load de-identified samples, train 3–5 staff
• Week 2: live use with staff approval on every output; we log everything
• Success metric: 30%+ reduction in minutes-per-completed-task, or a measurable lift in first-pass clean claims for the targeted denial type

Your staff stay the decision-makers; the tool drafts and cites sources. No system replacement, no data migration.

Would a 20-minute call with your revenue cycle or enrollment lead be useful? Happy to be pointed elsewhere if there's a better entry point.

This is a prepared outreach draft — a human on our team reviews and sends it, and any pilot would run under a written agreement including a BAA.

Thanks,
[Name], CasePilot
[Public contact info]

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Independent medical billing / RCM service bureau (10–50 staff, multi-specialty client base) — draft

**Subject:** Pilot: double appeals worked per biller with an AI drafting tool (2 weeks, free)

Hello,

You run a billing operation, so I'll be direct about the pitch: we build an AI assistant that drafts payer-specific denial appeals, redetermination letters, and documentation requests — pulling the relevant payer policy or coding guidance and citing it — so a biller reviews and sends instead of writing from scratch.

Why it matters to a shop your size: the constraint on revenue isn't leads, it's how many denials one biller can work in a day. If drafting time drops meaningfully, worked-claims volume goes up without a hire.

Proposed 2-week pilot:
• Week 1: pick your two highest-volume denial categories, load de-identified examples and the relevant payer policies, train 2–3 billers
• Week 2: live drafting with biller approval on every letter; we track time and outcomes
• Success metric: ≥40% reduction in minutes-per-appeal drafted and ≥90% of drafts judged 'send-ready with light edits' by your billers

Interested in a 20-minute walkthrough? If someone else owns operational tooling decisions, a pointer would help.

This is a prepared outreach draft — a human reviews and sends it, and any pilot runs under a written agreement with a BAA.

Regards,
[Name], CasePilot
[Public contact info]

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Nonprofit immigration legal services provider / DOJ-accredited representative program — draft

**Subject:** Pilot: AI assistant for policy-change case re-screening and form prep (2 weeks, free)

Hello,

We build AI web tools for immigration casework teams — the work your accredited representatives and paralegals do every day: form preparation, declaration and cover-letter drafting, case-file chronology, and re-screening pending cases when a policy or form version changes.

With how frequently rules and forms are shifting right now, the re-screening burden is the piece we think is most expensive and least visible. Our tool takes your case list and flags which matters need review against the current rule set, with citations your staff can verify.

Proposed 2-week pilot:
• Week 1: pick one case type (e.g., asylum affidavits, or a specific form's prep workflow); load de-identified samples; train 2–3 staff
• Week 2: live use with staff review and sign-off on every output; we log everything
• Success metric: ≥35% reduction in time per completed form/draft, and at least one full policy-change re-screen completed with zero missed cases flagged in a spot-check

We are not a law firm and the tool does not give legal advice — it drafts and cites, your staff decide. Happy to do a 20-minute call with your legal director.

This is a prepared outreach draft — a human on our team reviews and sends it, and any pilot runs under a written agreement.

Thank you,
[Name], CasePilot
[Public contact info]

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Community health worker / promotora program (nonprofit or health plan CHW team) — draft

**Subject:** Pilot: an AI co-pilot for CHWs doing benefits navigation (2 weeks, free)

Hello,

We build AI web tools for community health workers and promotoras — the parts of the job that are pure paperwork drag: assembling SNAP/Medicaid/utility-assistance applications, drafting client action plans in plain language, and writing up visit notes that satisfy program reporting.

The premise: your CHWs already know the right answer. The tool should remove the document assembly and write-up time, not add a workflow.

Proposed 2-week pilot:
• Week 1: pick 1–2 workflows (application packet assembly is the usual starting point); train 3–5 CHWs; agree on de-identification
• Week 2: live use with CHW review before anything goes to a client; we measure time and quality
• Success metric: 30%+ reduction in minutes per completed application/note, with CHWs rating drafts as usable with light edits ≥80% of the time

If it works, the case for scale is straightforward: hours returned to client-facing work per CHW per week.

Would 20 minutes with your CHW program manager be useful? Happy to be routed elsewhere if there's a better owner.

This is a prepared outreach draft — a human on our team reviews and sends it, and any pilot runs under a written agreement.

Thanks,
[Name], CasePilot
[Public contact info]

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Area Agency on Aging / SHIP benefits counseling program — draft

**Subject:** Pilot: AI assistant for SHIP counselors during Open Enrollment (2 weeks, free)

Hello,

We build AI web tools for benefits counselors who work across Medicare, Medigap, Medicaid, and extra-help programs — the research, comparison, and documentation work that surrounds every client conversation.

We know Open Enrollment compresses an enormous amount of that work into a few weeks, and much of it is done by trained volunteers and part-time counselors who need answers they can verify against source material.

Proposed 2-week pilot:
• Week 1: configure the tool on current-year Medicare/Medicaid plan and eligibility material for your region; train 3–5 counselors
• Week 2: live use during counseling sessions and follow-up documentation, with counselor approval before anything reaches a client
• Success metric: 30%+ reduction in time per completed counseling session write-up and plan comparison, plus a counselor-rated accuracy check on 15 sampled cases

Everything the tool produces is a draft with sources cited — your counselors remain the decision-makers, and nothing here substitutes for official program guidance.

Would a 20-minute call with your SHIP program manager be worthwhile before the next enrollment cycle?

This is a prepared outreach draft — a human on our team reviews and sends it, and any pilot runs under a written agreement.

Thank you,
[Name], CasePilot
[Public contact info]

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Legal aid society — public benefits and insurance appeals unit — draft

**Subject:** Pilot: AI assistant for benefits-denial appeals and hearing prep (2 weeks, free)

Hello,

We build AI web tools for legal aid advocates working on public benefits and insurance denials — intake triage, hearing-packet assembly, and first-draft appeal letters and hearing briefs built from the case file, with citations to the governing rules and to your own prior successful filings.

We're offering a short pilot to two or three programs. The honest goal on our side is to learn whether time savings in drafting and packet assembly translate into more cases touched per advocate per month.

Proposed 2-week pilot:
• Week 1: choose one case type (e.g., SNAP or Medicaid termination appeals); load de-identified samples plus your own template and rule references; train 2–4 advocates
• Week 2: live drafting with advocate review and attorney sign-off on every output
• Success metric: ≥35% reduction in time-to-first-draft and hearing-packet assembly time, with attorney-rated quality on 10 sampled drafts

We are not a law firm and the tool does not provide legal advice; it drafts and cites, and your advocates decide.

Would 20 minutes with the managing attorney of your benefits unit be useful?

This is a prepared outreach draft — a human on our team reviews and sends it, and any pilot runs under a written agreement.

Regards,
[Name], CasePilot
[Public contact info]

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Independent insurance agency / public adjuster practice handling claim documentation — draft

**Subject:** Pilot: AI drafting for claims documentation and coverage correspondence (2 weeks, free)

Hello,

We build AI web tools for claims-side insurance work — drafting coverage analysis memos, proof-of-loss and claim narratives, and carrier correspondence with the relevant policy language quoted and cited, so you review and send rather than write from scratch.

We're looking for two or three small agencies or adjusting practices to run a free 2-week pilot.

Proposed structure:
• Week 1: pick one document type (e.g., proof-of-loss packages or carrier follow-up letters); load de-identified samples and your standard policy forms; train 2–3 staff
• Week 2: live drafting with your review and approval on every document; we track time and edit rates
• Success metric: ≥40% reduction in minutes per document drafted and ≥85% of drafts judged send-ready with light edits

No system replacement and no policy data migration — this sits alongside whatever you use now.

Would a 20-minute walkthrough be useful? If tooling decisions sit with someone else at the agency, a pointer would help.

This is a prepared outreach draft — a human on our team reviews and sends it, and any pilot runs under a written agreement.

Thanks,
[Name], CasePilot
[Public contact info]

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

---
*Outreach data is stored separately from research output under `outreach/`. Prospect records accumulate via these PRs.*
