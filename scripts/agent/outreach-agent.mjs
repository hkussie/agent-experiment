import { writeFileSync, mkdirSync, appendFileSync, existsSync, readFileSync } from "node:fs";

const log = (...a) => console.log("[outreach]", ...a);

const env = process.env;
const LLM_BASE_URL = (env.LLM_BASE_URL || "https://ollama.com").replace(/\/+$/, "");
const LLM_API_KEY = env.LLM_API_KEY || "";
const MODEL = env.LLM_MODEL || "gpt-oss:120b";
const SITE = env.ATLASSIAN_SITE;
const EMAIL = env.ATLASSIAN_EMAIL;
const TOKEN = env.ATLASSIAN_API_TOKEN;
const PROJECT = env.ATLASSIAN_PROJECT;
const ISSUE_TYPE = env.ATLASSIAN_ISSUE_TYPE || "Story";
const DRY_RUN = env.DRY_RUN === "1";
const SEEDS = [
  "government benefits pilot program",
  "community health worker software",
  "medical billing RCM startup",
  "immigration legal tech",
  "county social services software",
];

const today = new Date().toISOString().slice(0, 10);
const runId = env.GITHUB_RUN_ID || "local";
const outDir = `outreach/${today}-${runId}`;

function writeOutput(k, v) {
  if (DRY_RUN) return;
  if (process.env.GITHUB_OUTPUT && existsSync(process.env.GITHUB_OUTPUT)) {
    appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
  }
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "casepilot-outreach-agent/0.1" } });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json();
}

async function chat(system, user, maxTokens) {
  const headers = { "content-type": "application/json" };
  if (LLM_API_KEY) headers.Authorization = `Bearer ${LLM_API_KEY}`;
  const call = async () => {
    const res = await fetch(`${LLM_BASE_URL}/v1/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.4,
        max_tokens: maxTokens,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) throw new Error(`LLM ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? "";
  };
  for (let i = 0; i < 2; i++) {
    const content = await call();
    if (content.trim() !== "") return content;
    log(`empty LLM response${i === 0 ? " — retrying once" : ""}`);
  }
  throw new Error("LLM returned empty content twice");
}

function tryParseJson(raw) {
  const cleaned = raw.replace(/```json/gi, "```").split("```").map((s) => s.trim()).filter((s) => s.startsWith("{") || s.startsWith("["));
  const candidates = cleaned.length > 0 ? cleaned : [raw.replace(/```json|```/g, "").trim()];
  for (const c of candidates) {
    try {
      return JSON.parse(c);
    } catch {
      continue;
    }
  }
  throw new Error(`unparseable LLM JSON (first 200 chars): ${raw.slice(0, 200)}`);
}

function adfDoc(blocks) {
  return { type: "doc", version: 1, content: blocks };
}
const p = (text) => ({ type: "paragraph", content: [{ type: "text", text: String(text).slice(0, 3000) }] });
const h = (text) => ({ type: "paragraph", content: [{ type: "text", text, marks: [{ type: "strong" }] }] });
const bullets = (items) => ({
  type: "bulletList",
  content: items.map((t) => ({ type: "listItem", content: [p(t)] })),
});

const SYSTEM = `You are the outreach pipeline agent for CasePilot, a "$15-an-Hour Expert" product: AI-backed web tools that let non-credentialed workers do expert casework in benefits, insurance claims, medical billing, and immigration paperwork.

Your job: identify and prepare trial prospects — agencies, nonprofits, clinics, RCM shops, county benefits offices, immigration services — that could pilot the product, and draft outreach materials for a human to review and send.

ABSOLUTE RULES:
- Never fabricate specific contact emails, phone numbers, or named individuals. Reference real organizations only when they are widely known; otherwise describe the organization archetype and its publicly available contact channel (e.g., "county benefits office — public intake form / admin line").
- Outreach drafts are preparation only. A human decides whether to send anything. Note this in every draft.
- Ground prospect rationale in the provided market signals where possible.

Respond with ONLY a JSON object:
{"prospects":[{"name":"org or archetype name","type":"benefits|insurance|medical_billing|immigration|mixed","region":"state/region or 'US-wide'","why_fit":"concrete reasoning tied to the product thesis and the signals","contact_channel":"public channel only (form, directory, admin line) — never a fabricated personal contact","outreach_draft":{"subject":"...","body":"..."},"trial_plan":"2-week pilot outline with success metric","priority":"high|medium|low"}]}
Max 8 prospects, sorted by priority.`;

async function gatherSignals(focus) {
  const sources = [];
  const queries = focus ? [focus, ...SEEDS.slice(0, 2)] : SEEDS;
  for (const q of queries) {
    try {
      const data = await fetchJson(`https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=4`);
      const hits = data.hits.map((h) => ({ title: h.title, url: h.url, points: h.points, date: h.created_at }));
      sources.push({ name: `HN: ${q}`, hits });
    } catch (e) {
      log("signal fetch failed for", q, e.message);
    }
  }
  return sources;
}

async function main() {
  if (!LLM_API_KEY && LLM_BASE_URL.includes("ollama.com")) {
    log("no LLM_API_KEY — exiting");
    return;
  }
  const focus = process.argv[2] || "";
  const signals = await gatherSignals(focus);
  const context = signals
    .map((s) => `## ${s.name}\n${s.hits.map((h) => `- ${h.title} (${h.points} pts, ${h.date?.slice(0, 10)}) ${h.url ?? ""}`).join("\n")}`)
    .join("\n\n");

  const raw = await chat(
    SYSTEM,
    `Outreach focus (may be empty): ${focus || "(general weekly scan)"}\n\nMarket signals gathered today:\n\n${context}\n\nBuild this week's prospect pipeline.`,
    9000,
  );
  const parsed = tryParseJson(raw);
  const prospects = (parsed.prospects ?? []).slice(0, 8);
  log(`${prospects.length} prospect(s)`);

  mkdirSync(outDir, { recursive: true });
  writeFileSync(`${outDir}/prospects.json`, JSON.stringify({ date: today, focus, prospects }, null, 2));

  const report = `# Outreach pipeline — ${today}

${focus ? `Focus: ${focus}\n` : ""}
Prepared by the outreach agent. **Nothing has been sent** — drafts below are for human review.

| Prospect | Type | Region | Priority | Contact channel |
|---|---|---|---|---|
${prospects.map((pr) => `| ${pr.name} | ${pr.type} | ${pr.region} | ${pr.priority} | ${String(pr.contact_channel).replace(/\|/g, "\\|")} |`).join("\n")}

## Why they fit

${prospects.map((pr) => `### ${pr.name}
${pr.why_fit}

**Suggested 2-week trial:** ${pr.trial_plan}`).join("\n\n")}

## Draft outreach

${prospects.map((pr) => `### ${pr.name} — draft

**Subject:** ${pr.outreach_draft?.subject ?? "n/a"}

${pr.outreach_draft?.body ?? "n/a"}

*(draft prepared by agent — a human reviews, personalizes, and decides whether to send)*`).join("\n\n")}

---
*Outreach data is stored separately from research output under \`outreach/\`. Prospect records accumulate via these PRs.*
`;
  writeFileSync(`${outDir}/report.md`, report);

  if (!existsSync("outreach/index.md")) {
    writeFileSync("outreach/index.md", "# Outreach pipeline index\n\n| Date | Prospects | Report |\n|---|---|---|\n");
  }
  appendFileSync("outreach/index.md", `| ${today} | ${prospects.length} | outreach/${today}-${runId}/report.md |\n`);

  if (!DRY_RUN && SITE && EMAIL && TOKEN && PROJECT) {
    try {
      const auth = `Basic ${Buffer.from(`${EMAIL}:${TOKEN}`).toString("base64")}`;
      const res = await fetch(`https://${SITE}/rest/api/3/issue`, {
        method: "POST",
        headers: { Authorization: auth, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          fields: {
            project: { key: PROJECT },
            summary: `[Outreach] Scan ${today} — ${prospects.length} trial prospects`,
            issuetype: { name: ISSUE_TYPE },
            labels: ["outreach", "autonomous"],
            description: adfDoc([
              p("Weekly outreach pipeline scan produced new trial prospects."),
              h("Top prospects"),
              bullets(prospects.slice(0, 3).map((pr) => `${pr.name} (${pr.type}, ${pr.region}, priority ${pr.priority})`)),
              p("Full pipeline and draft outreach live in the outreach PR. A human reviews before anything is sent."),
            ]),
          },
        }),
      });
      if (res.ok) {
        const created = await res.json();
        log("filed ticket", created.key);
      } else {
        log("jira create failed:", res.status);
      }
    } catch (e) {
      log("jira failed:", e.message);
    }
  }

  writeOutput("date", today);
  writeOutput("branch", `agent/outreach-${today}-${runId}`);
  writeOutput("report", `${outDir}/report.md`);
  log(`done — pipeline at ${outDir}/report.md`);
}

main().catch((e) => {
  log("fatal:", e);
  process.exit(0);
});
