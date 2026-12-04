# Market scan — 2026-12-04


Run by the research agent (workflow dispatch). Sources consulted:

| Source | Result |
|---|---|
| YC Requests for Startups | — |
| HN: AI benefits administration | 3 hits |
| HN: insurance claims AI | 5 hits |
| HN: medical billing automation | 4 hits |
| HN: immigration paperwork AI | 3 hits |
| HN: AI copilot for caseworkers | 0 hits |

## Ideas

### 1. Policy-as-Code Desk: non-credentialed analysts who compile payer policy updates into tested claim rules ([KAN-16](https://expert-on-demand.atlassian.net/browse/KAN-16))
- **Hypothesis:** A non-credentialed analyst with an LLM plus a backtest harness can turn a payer medical-policy update into claim-scrubbing rules that match or beat an incumbent rules vendor's precision/recall on held-out adjudicated claims, at under ~$50 marginal cost per update.
- **Evidence:** HN item 'Spec-driven AI development for insurance claims rule changes [video]' (2026-11-04) — practitioners describe the recurring-policy-change engineering loop, not model quality, as the core problem.; CNBC (2026-10-01, via HN): 'BCBS blames AI as nearly $1B in questionable hospital charges appear' — shows real money turning on rule/policy mismatch at the payer-provider boundary, and shows AI is already inside adjudication.; YC RFS 'The $15-an-Hour Expert' (Brad Flora) names medical billing and insurance claims explicitly as credential-bottleneck domains.; Skeptical read: the HN signal is a single 1-point post — directional only. Rule-maintenance vendors already exist; this must win on cost-per-update and auditability, not novelty.
- **Customer:** Revenue-cycle ops directors at mid-size RCM/billing firms and hospital systems who pay per update or per seat; the worker feeling the pain is the certified coder/analyst doing constant rework.
- **Next experiment:** Recruit one RCM firm; take 10 payer policy updates they already implemented last quarter. Hire one non-credentialed analyst (no CPC) plus a Claude-based harness to write rules for 10 of them, backtest on 500 claims with known adjudication outcomes, and blind-compare precision/recall vs. the firm's shipped rules. Two weeks, one hire, no product build. Kill if recall is below the incumbent's on any update class.
- **Confidence:** medium

### 2. Claims-prep bench: unlicensed analysts + AI behind licensed public adjusters and policyholder firms ([KAN-17](https://expert-on-demand.atlassian.net/browse/KAN-17))
- **Hypothesis:** One unlicensed analyst with an AI prep pipeline can produce policyholder claim/appeal packets that a licensed public adjuster signs off with under 30 minutes of edits and that settle at least as well as packets built the traditional way.
- **Evidence:** Wired via HN, 138 pts (2026-08-31): 'You Know Who Hates AI? Insurance Claims Adjusters' — carrier-side adjusters are overloaded and hostile to their own AI tooling; that is a capacity and trust gap on the side that decides claims.; Launch HN: Coverage Cat (YC S22), 54 pts — consumers already pay for a 'personal agent' on their side of insurance, evidence of willingness to pay for advocacy.; YC RFS names insurance claims; state public-adjuster licensing is exactly the credential bottleneck the thesis describes (a licensed principal can supervise unlicensed prep staff).; Skeptical read: contingency-fee public adjusting is small-ticket, seasonally lumpy, and licensed per state — this may only pencil out for property/hail/wildfire volumes or when sold to claims law firms instead of consumers.
- **Customer:** Licensed public adjusting firms and policyholder-side claims attorneys who cannot hire licensed staff fast enough; the claimant pays a contingency fee and the firm pays per packet or per seat.
- **Next experiment:** Take 8-10 closed or live claims from one PA firm. Have one unlicensed analyst + AI produce the full packet (damage narrative, scope, comparables, appeal letter). Measure PA edit minutes, get 3 blind PAs to rate 'would send as-is,' and compare cycle time to the firm's last 10 packets. Two weeks; no engineering beyond prompts and a doc template. Invalidated if median edits exceed 30 minutes or the firm won't put a real claim through it.
- **Confidence:** low

### 3. RFE response desk: a paralegal-plus-AI factory for one immigration visa category ([KAN-18](https://expert-on-demand.atlassian.net/browse/KAN-18))
- **Hypothesis:** A trained non-attorney using an LLM pipeline can draft Requests-for-Evidence responses that three blind-reviewing immigration attorneys would file with under 20 minutes of edits, in a single visa category, at under ~$150 marginal cost per response.
- **Evidence:** YC RFS names immigration paperwork as a credential-bottleneck domain; DOJ recognition/accreditation and bar rules mean the product must sell to firms, not consumers.; HN Show HN: visapics (2025-09-29) built a 4-model pipeline for 952 photo specs across 172 countries — proof that immigration's long-tail spec complexity is where individuals burn hours, and that point tools get built while nobody owns the end-to-end casework.; Skyvern (422 pts, LLM+CV browser automation) and the EHR pathology-billing Show HN show the enabling layer for legacy-portal work now exists; the missing piece is the supervised human expert, not the automation.; Skeptical read: HN coverage of immigration AI is nearly empty (a photo-spec tool and unrelated Ask HNs), so demand is unproven on this channel — validate with firms directly, not with launch posts.
- **Customer:** Small immigration firms (2-10 attorneys) drowning in RFEs and their paralegals; the firm pays per response or per seat, priced against paralegal hours and attorney review time.
- **Next experiment:** Sign one firm; collect 10 anonymized past RFEs with the responses actually filed plus outcomes. Run the pipeline with one paralegal-level operator, then have 3 outside immigration attorneys blind-grade on 'file as-is' (1-5) and edit minutes. Kill if median edits exceed 30 minutes or any grader flags a fabricated citation — the hallucination rate, not the writing quality, is the real risk.
- **Confidence:** low

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; humans close the loop on priority.*
