import { writeFileSync, mkdirSync, appendFileSync, existsSync } from "node:fs";

const log = (...a) => console.log("[research]", ...a);

const env = process.env;
const LLM_BASE_URL = (env.LLM_BASE_URL || "https://ollama.com").replace(/\/+$/, "");
const LLM_API_KEY = env.LLM_API_KEY || "";
const MODEL = env.LLM_MODEL || "gpt-oss:120b";
const SITE = env.ATLASSIAN_SITE;
const EMAIL = env.ATLASSIAN_EMAIL;
const TOKEN = env.ATLASSIAN_API_TOKEN;
const PROJECT = env.ATLASSIAN_PROJECT;
const ISSUE_TYPE = env.ATLASSIAN_ISSUE_TYPE || "Story";
const SEEDS = [
  "AI benefits administration",
  "insurance claims AI",
  "medical billing automation",
  "immigration paperwork AI",
  "AI copilot for caseworkers",
];

const today = new Date().toISOString().slice(0, 10);
const runId = env.GITHUB_RUN_ID || "local";
const outDir = `research/${today}-${runId}`;

async function fetchJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "casepilot-research-agent/0.1" } });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, { headers: { "User-Agent": "casepilot-research-agent/0.1" } });
  if (!res.ok) throw new Error(`${url} -> ${res.status}`);
  return res.text();
}

function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function gatherSources(focus) {
  const sources = [];
  try {
    const rfs = await fetchText("https://www.ycombinator.com/rfs");
    sources.push({ name: "YC Requests for Startups", url: "https://www.ycombinator.com/rfs", excerpt: stripHtml(rfs).slice(0, 4000) });
  } catch (e) {
    log("RFS fetch failed:", e.message);
  }
  const queries = focus ? [focus, ...SEEDS.slice(0, 3)] : SEEDS;
  for (const q of queries) {
    try {
      const data = await fetchJson(`https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(q)}&tags=story&hitsPerPage=5`);
      const hits = data.hits.map((h) => ({ title: h.title, url: h.url, points: h.points, comments: h.num_comments, date: h.created_at }));
      sources.push({ name: `HN: ${q}`, url: `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(q)}&tags=story`, hits });
    } catch (e) {
      log("HN fetch failed for", q, e.message);
    }
  }
  return sources;
}

async function chat(system, user, maxTokens) {
  const headers = { "content-type": "application/json" };
  if (LLM_API_KEY) headers.Authorization = `Bearer ${LLM_API_KEY}`;
  const res = await fetch(`${LLM_BASE_URL}/v1/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: MODEL,
      temperature: 0.3,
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
}

async function callLlm(sources, focus) {
  const context = sources
    .map((s) => {
      let body = "";
      if (s.excerpt) body = s.excerpt;
      if (s.hits) body = s.hits.map((h) => `- ${h.title} (${h.points} pts, ${h.date?.slice(0, 10)}) ${h.url ?? ""}`).join("\n");
      return `## ${s.name}\n${body}`;
    })
    .join("\n\n");

  const system = `You are the research agent for CasePilot, a product implementing the "$15-an-Hour Expert" thesis: AI-backed web tools that let non-credentialed workers do expert casework in benefits, insurance claims, medical billing, and immigration paperwork. Your job: find market signals and turn them into concrete, novel product ideas and experiments. Be specific and skeptical; cite evidence from the provided sources. Respond with ONLY a JSON array, no prose.`;

  const user = `Research focus (may be empty): ${focus || "(general weekly scan)"}

Sources gathered today:

${context}

Produce a JSON array of up to 3 product ideas. Each item:
{
  "title": "short idea title",
  "hypothesis": "one-sentence falsifiable hypothesis",
  "evidence": ["signal from sources supporting the idea"],
  "customer": "who feels this pain and who pays",
  "next_experiment": "cheapest test that could invalidate the hypothesis in under two weeks",
  "confidence": "low|medium|high"
}`;

  return chat(system, user, 8000);
}

function parseIdeas(raw) {
  const cleaned = raw.replace(/```json/gi, "```").split("```").filter((s) => s.trim().startsWith("["));
  const candidate = cleaned[0]?.replace(/```/g, "").trim() ?? raw.trim();
  try {
    const parsed = JSON.parse(candidate);
    if (!Array.isArray(parsed) || parsed.length === 0) throw new Error("no ideas parsed");
    return parsed;
  } catch (e) {
    console.error("[research] raw LLM output (first 500 chars):", candidate.slice(0, 500));
    throw e;
  }
}

function jiraAuth() {
  if (!SITE || !EMAIL || !TOKEN || !PROJECT) return null;
  return `Basic ${Buffer.from(`${EMAIL}:${TOKEN}`).toString("base64")}`;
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

async function searchIssues(auth, jql) {
  const body = JSON.stringify({ jql, fields: ["key", "summary"], maxResults: 5 });
  let res = await fetch(`https://${SITE}/rest/api/3/search/jql`, {
    method: "POST", headers: { Authorization: auth, "content-type": "application/json", accept: "application/json" }, body,
  });
  if (res.status === 404 || res.status === 410) {
    res = await fetch(`https://${SITE}/rest/api/3/search?jql=${encodeURIComponent(jql)}&fields=key,summary&maxResults=5`, {
      headers: { Authorization: auth, accept: "application/json" },
    });
  }
  if (!res.ok) throw new Error(`jira search ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()).issues ?? [];
}

async function createIssue(auth, idea) {
  const jqlTitle = idea.title.replace(/"/g, '\\"').slice(0, 40);
  let existing = [];
  try {
    existing = await searchIssues(auth, `project = "${PROJECT}" AND summary ~ "${jqlTitle}" AND statusCategory != Done`);
  } catch (e) {
    log("dedupe search failed:", e.message);
  }
  if (existing.length > 0) {
    log("skip existing ticket", existing[0].key);
    return { key: existing[0].key, url: `https://${SITE}/browse/${existing[0].key}`, deduped: true };
  }
  const fields = {
    project: { key: PROJECT },
    summary: `[Research] ${idea.title}`.slice(0, 250),
    issuetype: { name: ISSUE_TYPE },
    labels: ["idea-generation", "autonomous"],
    description: adfDoc([
      h("Hypothesis"),
      p(idea.hypothesis),
      h("Evidence"),
      bullets(idea.evidence ?? []),
      h("Customer"),
      p(idea.customer ?? "n/a"),
      h("Next experiment"),
      p(idea.next_experiment ?? "n/a"),
      h("Confidence"),
      p(idea.confidence ?? "n/a"),
      p(`Filed by research agent on ${today}.`),
    ]),
  };
  const res = await fetch(`https://${SITE}/rest/api/3/issue`, {
    method: "POST",
    headers: { Authorization: auth, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ fields }),
  });
  if (!res.ok) throw new Error(`jira create ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const created = await res.json();
  log("created", created.key);
  return { key: created.key, url: `https://${SITE}/browse/${created.key}`, deduped: false };
}

function writeOutput(k, v) {
  if (process.env.GITHUB_OUTPUT && existsSync(process.env.GITHUB_OUTPUT)) {
    appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
  }
}

async function main() {
  if (!LLM_API_KEY && LLM_BASE_URL.includes("ollama.com")) {
    log("no LLM_API_KEY for Ollama cloud — exiting");
    return;
  }
  if (LLM_BASE_URL.includes("api.anthropic.com") || LLM_BASE_URL.includes("openai.com")) {
    log("this loop is wired for the OpenAI-compatible chat API (e.g. Ollama). Set LLM_BASE_URL accordingly.");
    return;
  }
  const focus = process.argv[2] || "";
  log("gathering sources…");
  const sources = await gatherSources(focus);
  log("calling LLM…");
  const ideas = parseIdeas(await callLlm(sources, focus));

  const auth = jiraAuth();
  if (!auth) log("Atlassian secrets missing — tickets will NOT be filed");

  const filed = [];
  for (const idea of ideas) {
    if (auth) {
      try {
        filed.push({ ...idea, ticket: await createIssue(auth, idea) });
      } catch (e) {
        log("ticket failed:", e.message);
        filed.push({ ...idea, ticket: null, ticketError: e.message });
      }
    } else {
      filed.push({ ...idea, ticket: null });
    }
  }

  mkdirSync(outDir, { recursive: true });
  const sourcesMd = sources
    .map((s) => s.hits ? `| ${s.name} | ${s.hits.length} hits |` : `| ${s.name} | — |`)
    .join("\n");
  const report = `# Market scan — ${today}

${focus ? `Focus: ${focus}\n` : ""}
Run by the research agent (workflow dispatch). Sources consulted:

| Source | Result |
|---|---|
${sourcesMd}

## Ideas

${filed
  .map(
    (f, i) => `### ${i + 1}. ${f.title} ${f.ticket ? `([${f.ticket.key}](${f.ticket.url}))` : "_(no ticket filed)_"}
- **Hypothesis:** ${f.hypothesis}
- **Evidence:** ${(f.evidence ?? []).map((e) => e.replace(/\|/g, "\\|")).join("; ")}
- **Customer:** ${f.customer}
- **Next experiment:** ${f.next_experiment}
- **Confidence:** ${f.confidence}`
  )
  .join("\n\n")}

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; humans close the loop on priority.*
`;
  writeFileSync(`${outDir}/report.md`, report);
  writeFileSync(`${outDir}/findings.json`, JSON.stringify({ date: today, sources, ideas: filed }, null, 2));
  writeOutput("date", today);
  writeOutput("branch", `agent/research-${today}-${runId}`);
  writeOutput("report", `${outDir}/report.md`);
  log(`done: ${filed.length} idea(s), report at ${outDir}/report.md`);
}

main().catch((e) => {
  log("fatal:", e);
  process.exit(0);
});
