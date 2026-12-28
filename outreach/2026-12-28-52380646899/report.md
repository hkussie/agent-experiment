# Outreach pipeline — 2026-12-28


Prepared by the outreach agent. **Nothing has been sent** — drafts below are for human review.

| Prospect | Type | Region | Priority | Contact channel |
|---|---|---|---|---|
| County human services / benefits eligibility office (archetype: mid-size county, 200k–800k residents) | benefits | US-wide (target 3–5 counties across Midwest and Southeast) | high | County government main directory — public benefits/admin line and the general 'contact us' web form on the county human services page. No named individual; route to 'Eligibility Program Manager' or 'Benefits Administration.' |
| Federally Qualified Health Center / community health center with an in-house enrollment & patient navigation team (archetype) | medical_billing | US-wide (HRSA Find-a-Health-Center directory; target 4–6 FQHCs) | high | Organization's public main line or 'Contact Us' form, addressed to the Director of Patient Access / Enrollment & Outreach Manager. HRSA Find-a-Health-Center is the public directory for locating candidates. |
| Immigration legal services nonprofit (archetype: EOIR-recognized / CLINIC-affiliated organization with accredited representatives) | immigration | US-wide (target orgs in TX, CA, NY, FL, IL) | high | Public intake line or 'Get Help / Contact' web form listed on the organization's site; route to the Managing Attorney or Legal Services Director. CLINIC's public affiliate directory and the EOIR recognized-organizations list are the public ways to identify candidates. |
| Independent medical billing / RCM firm (archetype: 10–50 seat shop serving small provider groups) | medical_billing | US-wide (target firms listed in the HBMA public member directory) | medium | Firm's public 'Contact Us' form or general office line, addressed to the Operations Manager or Billing Manager. HBMA's public member directory is the discovery channel. |
| State Health Insurance Assistance Program (SHIP) / benefits counseling office (archetype) | benefits | US-wide (state SHIP programs; directory via eldercare.acl.gov) | medium | State SHIP program's public toll-free line or web contact form, listed on the state unit on aging site; route to the SHIP Director or Volunteer Coordinator. |
| LSC-funded legal aid society — public benefits practice group (archetype) | benefits | US-wide (target statewide or multi-county legal aid programs; LSC's public 'find legal aid' directory) | medium | Program's public intake line or 'Contact Us' form; address to the Managing Attorney of the Public Benefits practice group. LSC's public directory is the discovery channel. |
| Critical access hospital / rural health clinic patient financial services team (archetype) | medical_billing | US-wide (target rural facilities in the Mountain West and Deep South) | low | Hospital's public main line or 'Patient Financial Services / Billing' contact page; address to the Patient Financial Services Manager. State rural health association member directories are the discovery channel. |
| Community health worker / patient navigator collaborative (archetype: regional nonprofit network, not a single clinic) | mixed | US-wide (target regional CHW associations and navigator networks) | low | Network's public 'Contact' form or main office line, addressed to the Executive Director or Training Director. State/regional CHW association listings are the discovery channel. |

## Why they fit

### County human services / benefits eligibility office (archetype: mid-size county, 200k–800k residents)
The core CasePilot thesis — non-credentialed staff doing expert-level casework — maps directly onto county eligibility units, where SNAP/Medicaid/UI caseloads are processed by workers without specialized credentials under heavy backlog. The only benefits-adjacent signal in today's scan ('Ask HN: Taxpayer funded open source?', 2009) is old and thin, so treat this as thesis-driven rather than signal-driven; the real qualifier is any county publicly reporting eligibility backlogs or hiring surges for eligibility technicians (check county budget and job postings before outreach).

**Suggested 2-week trial:** Week 1: 60-min onboarding with 3–5 eligibility technicians; load 10 already-closed, de-identified cases as a dry run; capture baseline handle time from supervisor records. Week 2: technicians use CasePilot on live-but-supervised cases with a supervisor spot-check on every output; daily 15-min feedback call. Success metric: 25%+ reduction in average handle time across at least 20 completed cases with zero supervisor-flagged policy errors in the final week.

### Federally Qualified Health Center / community health center with an in-house enrollment & patient navigation team (archetype)
FQHCs run sliding-fee and Medicaid/CHIP enrollment with navigators and community health workers who are explicitly non-credentialed subject-matter generalists — the exact user CasePilot is built for. Today's scan supports the demand side indirectly: 'Is It Realistic to Find Volunteer Devs for a Non-Profit Medical Platform?' (2024) captures the chronic tooling gap at nonprofit medical organizations, and the CHW software signal set is thin but points at the same workforce. Best-fit sites are FQHCs that publicly report enrollment/navigation staffing in their annual report or careers page.

**Suggested 2-week trial:** Week 1: baseline from the prior month — applications submitted per navigator and return/denial rate; onboard 4–6 navigators; run CasePilot on new applications only. Week 2: full use plus a shared case-note review with the enrollment manager. Success metric: 30%+ more completed applications per navigator with a return/denial rate no worse than baseline, and navigators reporting they'd keep using it.

### Immigration legal services nonprofit (archetype: EOIR-recognized / CLINIC-affiliated organization with accredited representatives)
Immigration legal nonprofits run on partially accredited representatives and DOJ-accredited staff who do form-heavy casework under attorney supervision — a strong structural match for a tool that prepares expert-grade work product while a human signs off. Today's scan is noisy but directionally consistent: 'AI-powered tracker of Trump executive orders' (2025) reflects the policy churn that drives re-work and deadline risk in immigration filings, and the visa-focused items show continued founder/professional demand. Verify each org's public caseload or staffing statements before outreach; the signals are directional, not proof.

**Suggested 2-week trial:** Week 1: 45-min onboarding with 2–3 accredited reps/paralegals; attorney-supervisor defines what a 'complete, ready-for-review' case file looks like; run CasePilot on 5 new case packets. Week 2: live use with attorney review of every output. Success metric: 20%+ reduction in attorney review time per packet with no missed required evidence in the supervisor's audit of at least 10 packets.

### Independent medical billing / RCM firm (archetype: 10–50 seat shop serving small provider groups)
Small RCM shops staffed by certified coders and billing specialists are high-volume, rule-bound, and constantly training new hires on payer-specific nuance — a natural place for AI-prepared work product with a human sign-off. The 'medical billing RCM startup' signal set came back empty today, so this is a thesis-first prospect and should be qualified on observable pain (job postings for billers, public statements about denial volume or offshore staffing) rather than on today's scan.

**Suggested 2-week trial:** Week 1: pick one payer and one denial category (e.g., medical necessity); establish baseline prep minutes per appeal and current overturn rate over the prior 60 days; onboard 2–3 billers. Week 2: run the full appeal worklist through CasePilot. Success metric: 40%+ reduction in prep minutes per appeal with overturn rate at or above the historical baseline on 15+ appeals.

### State Health Insurance Assistance Program (SHIP) / benefits counseling office (archetype)
SHIP counselors are volunteers and part-time staff with no insurance credentials who nonetheless handle Medicare, Medicare Advantage, Part D, and MSP/LIS questions — pure CasePilot archetype, with documented seasonal crush during open enrollment. Today's scan offers no direct SHIP signal, so prioritize states whose public SHIP pages advertise volunteer shortages or counselor waitlists; that is the observable qualifier before any outreach.

**Suggested 2-week trial:** Week 1: onboard 3–5 counselors; baseline prep time per session from counselor self-report; run CasePilot on new intakes only. Week 2: full use plus a spot-check of 15 case notes against the program's documentation standard. Success metric: 20%+ lower session prep time and 90%+ of case notes meeting the program's documentation checklist.

### LSC-funded legal aid society — public benefits practice group (archetype)
Legal aid benefits units handle SNAP, Medicaid, TANF, and SSI appeals with a mix of attorneys, paralegals, and intake specialists — the paraprofessional-to-expert-work leap CasePilot sells. Today's scan contains no legal aid signal (the immigration legal tech items are adjacent at best), so qualify on public evidence of intake backlogs, hotline wait times, or unmet-demand statements in the program's annual report before adding to a send list.

**Suggested 2-week trial:** Week 1: supervisor defines the hearing-ready packet standard; baseline intake-to-packet hours from 10 recent closed cases; onboard 3 staff. Week 2: run all new benefits appeals through CasePilot. Success metric: 30%+ reduction in intake-to-hearing-ready hours across at least 8 packets, with supervisor rating 90%+ as complete on first review.

### Critical access hospital / rural health clinic patient financial services team (archetype)
Rural facilities run financial assistance, Medicaid presumptive eligibility, and charity-care screening with very small, generalist business-office staff — a strong one-person-does-everything fit for AI-prepared casework. No RCM or rural-health signal appeared in today's scan; this is thesis-driven and should be qualified on public evidence of small business-office headcount or published financial-assistance backlogs before outreach.

**Suggested 2-week trial:** Week 1: baseline screens per week, application completion rate, and minutes per screen from the prior month; onboard the financial services staff. Week 2: use CasePilot for all new financial-assistance and presumptive-eligibility screens. Success metric: 25%+ higher completion rate on financial assistance applications with no increase in minutes per screen.

### Community health worker / patient navigator collaborative (archetype: regional nonprofit network, not a single clinic)
These networks train and deploy CHWs across benefits, insurance, and immigration-adjacent navigation — the clearest real-world instance of non-credentialed workers doing expert-level casework, and a single pilot here reaches many member organizations. Caution: the 'community health worker software' signal set in today's scan is essentially noise (an agent-reviews Show HN, a local-LLM Ask HN, a 2022 investing launch), so this prospect is archetype-driven and should be qualified on the network's published training curriculum or its stated member-organization count before outreach.

**Suggested 2-week trial:** Week 1: recruit 3–5 member organizations (2 CHWs each); training director defines the documentation quality rubric; baseline completed applications per CHW per week. Week 2: live use across sites plus a weekly 30-min cross-site debrief. Success metric: 25%+ increase in completed applications per CHW and 85%+ of case notes scoring 'acceptable' on the network's own rubric — with an explicit go/no-go on whether a network-level rollout is worth discussing.

## Draft outreach

### County human services / benefits eligibility office (archetype: mid-size county, 200k–800k residents) — draft

**Subject:** Pilot idea: AI casework support for eligibility technicians (2 weeks, no cost)

Hello,

I'm reaching out to the benefits administration team at [County] Human Services.

We build CasePilot, a web tool that walks a staff member through a benefits case — document collection, policy lookups, notice drafting, and case notes — so newer eligibility technicians can handle complex SNAP/Medicaid cases with less supervision. It does not make eligibility determinations; it prepares the casework so a human decides.

We're looking for two or three counties to run a short, no-cost pilot with a small group of technicians. The pilot is two weeks, requires no IT integration, and we'd measure one thing: time-to-complete on a sample of cases versus your current baseline. You keep all data and can stop at any point.

If this is worth 20 minutes, I'd welcome a call with whoever owns eligibility training or QA. If it isn't, a pointer to the right person would be just as helpful.

Thank you for your time,
[Name], CasePilot

Note: this is a prepared outreach draft. A human reviews and decides whether to send; nothing has been sent automatically.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Federally Qualified Health Center / community health center with an in-house enrollment & patient navigation team (archetype) — draft

**Subject:** Free 2-week pilot: casework support for your enrollment navigators

Hello,

I'm writing to the patient access / enrollment team at [Health Center].

Your navigators and community health workers often carry complex Medicaid, CHIP, and sliding-fee cases without formal billing or benefits credentials. We make CasePilot, a browser tool that guides a navigator through that casework — required documents, program rules, application drafts, and a clean case note — so the work is consistent across staff and easier to hand off.

We're offering a two-week, no-cost pilot to a handful of health centers. No IT project, no integration: your team logs in and works cases. We'd track two numbers together — applications completed per navigator per week, and denial/return rate on submitted applications.

Would a 20-minute call with your enrollment or patient access lead be reasonable? If someone else owns this, I'd appreciate being pointed their way.

Thank you,
[Name], CasePilot

Note: prepared draft for human review. Not sent; sending is a human decision.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Immigration legal services nonprofit (archetype: EOIR-recognized / CLINIC-affiliated organization with accredited representatives) — draft

**Subject:** 2-week pilot: casework prep tool for accredited reps and paralegals

Hello,

I'm reaching out to the legal services team at [Organization].

CasePilot is a web tool built for the people who actually assemble immigration casework — accredited representatives, paralegals, and legal assistants working under attorney supervision. It walks through form packets, evidence checklists, declaration drafts, and case notes, flagging gaps before the file reaches a supervising attorney. It does not give legal advice or file anything; a human reviews and signs every output.

We're inviting a small number of legal services organizations into a free two-week pilot with two or three staff members. No integration, no data migration, and you can end it at any time.

If your team is carrying more cases than it can prepare, I'd welcome 20 minutes to see whether this is useful. If there's a better person to speak with, I'd be grateful for the redirect.

Thank you,
[Name], CasePilot

Note: prepared outreach draft. A human reviews, edits, and decides whether anything is sent.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Independent medical billing / RCM firm (archetype: 10–50 seat shop serving small provider groups) — draft

**Subject:** Pilot: cutting denial-appeal prep time for your billing team

Hello,

I'm writing to the operations team at [Firm].

CasePilot is a web tool for billing and coding staff that prepares the repetitive parts of RCM work — pulling the payer policy that applies, assembling appeal and reconsideration packets, drafting patient-facing explanations, and writing a clean note for the file. Your billers and coders stay in control of every submission; the tool does the prep.

We're running free two-week pilots with a few independent RCM shops. Setup is a login, not an integration. We'd measure appeal prep time and first-pass appeal overturn rate on a defined worklist before and after.

The obvious question is whether this fits your payers and specialty mix — that's a 20-minute conversation, and I'm happy to have it with whoever runs day-to-day operations.

Thank you,
[Name], CasePilot

Note: drafted for human review only. Nothing has been sent; a human decides whether to send.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### State Health Insurance Assistance Program (SHIP) / benefits counseling office (archetype) — draft

**Subject:** Two-week pilot: counselor support tool ahead of open enrollment

Hello,

I'm writing to the [State] SHIP program team.

Your counselors handle Medicare, Part D, and Medicare Savings Program questions with enormous variation in experience level — and every open enrollment season the queue outruns the staff. CasePilot is a web tool that guides a counselor through an intake: the right screening questions, the plan-comparison and MSP/LIS rules that apply, a written summary for the beneficiary, and a case note for your records. The counselor makes the recommendation; the tool does the preparation.

We'd like to offer a free two-week pilot to a small group of counselors, timed so it's tested before the enrollment rush rather than during it. No IT project — counselors log in to a browser. We'd measure average counseling session prep time and completeness of case documentation against your current process.

Would a short call with the SHIP director or volunteer coordinator be possible? If there's a better contact, I'd appreciate the pointer.

Thank you,
[Name], CasePilot

Note: prepared draft for human review. A human decides whether to send; nothing was sent automatically.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### LSC-funded legal aid society — public benefits practice group (archetype) — draft

**Subject:** Pilot: help paralegals and intake staff prepare benefits appeals

Hello,

I'm reaching out to the public benefits practice at [Organization].

CasePilot is a web tool for the paralegals and intake specialists who prepare SNAP, Medicaid, TANF, and SSI appeals — the people who assemble the hearing packet, track the agency's deadlines, and draft the client declaration while an attorney supervises. The tool handles the preparation and the checklisting; the attorney reviews and signs.

We're offering a free two-week pilot to a small number of legal aid programs, with two or three staff members and no IT work on your side. We would measure one thing together: hours from intake to a hearing-ready packet, plus the supervisor's assessment of packet completeness.

If your benefits practice is turning away cases for lack of capacity, that's exactly the problem we're trying to test against. Would 20 minutes with the practice group lead be feasible?

Thank you,
[Name], CasePilot

Note: prepared outreach draft only — a human reviews and decides whether to send.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Critical access hospital / rural health clinic patient financial services team (archetype) — draft

**Subject:** Free pilot: financial assistance and presumptive eligibility screening support

Hello,

I'm writing to the patient financial services team at [Hospital].

At a rural facility, the same two or three people usually handle financial assistance screening, Medicaid presumptive eligibility, charity care documentation, and the patient conversation about all of it. CasePilot is a browser tool that prepares that casework: the right screening questions, the program rules that apply to this patient, the assistance application draft, and a note for the file. Your staff member makes the call and signs off.

We're offering a no-cost two-week pilot to a few rural facilities. Nothing to install and nothing to integrate. We'd measure application completion rate on screened patients and time spent per screening.

If this is worth 20 minutes, I'd be glad to talk with whoever owns patient financial services. If another person is the right contact, I'd appreciate the redirect.

Thank you,
[Name], CasePilot

Note: draft prepared for human review. A person decides whether to send anything.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

### Community health worker / patient navigator collaborative (archetype: regional nonprofit network, not a single clinic) — draft

**Subject:** Pilot partnership: casework tool for your CHW members

Hello,

I'm writing to the team at [Network].

Your members do some of the hardest casework there is — benefits applications, insurance navigation, referrals — usually without formal credentials and often across several programs at once. CasePilot is a browser tool built for exactly that: it walks a CHW through the intake, surfaces the program rules that apply, drafts the application and the client-facing summary, and produces a case note that a supervisor or partner agency can act on.

Rather than pilot with a single clinic, we'd like to pilot with a network: three to five of your member organizations, two weeks, no cost, no integration. We'd measure completed applications per CHW and documentation quality as judged by your training staff.

Would a short call with your training or programs lead make sense? And if you'd rather we start with one member organization, we're glad to do that instead.

Thank you,
[Name], CasePilot

Note: prepared outreach draft. Human review required; sending is a human decision.

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*

---
*Outreach data is stored separately from research output under `outreach/`. Prospect records accumulate via these PRs.*
