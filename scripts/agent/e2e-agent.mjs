import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, appendFileSync, existsSync } from "node:fs";

const log = (...a) => console.log("[e2e-agent]", ...a);

const env = process.env;
const today = new Date().toISOString().slice(0, 10);
const runId = env.GITHUB_RUN_ID || "local";
const outDir = `ops/${today}-${runId}`;
const BASE_URL = env.PLAYWRIGHT_BASE_URL || "";
const LLM_BASE_URL = (env.LLM_BASE_URL || "https://ollama.com").replace(/\/+$/, "");
const LLM_API_KEY = env.LLM_API_KEY || "";
const TRIAGE_MODEL = env.LLM_MODEL || "gpt-oss:120b";
const SITE = env.ATLASSIAN_SITE;
const EMAIL = env.ATLASSIAN_EMAIL;
const TOKEN = env.ATLASSIAN_API_TOKEN;
const PROJECT = env.ATLASSIAN_PROJECT;
const BUG_TYPE = env.ATLASSIAN_ISSUE_TYPE_BUG || "Bug";

function writeOutput(k, v) {
  if (process.env.GITHUB_OUTPUT && existsSync(process.env.GITHUB_OUTPUT)) {
    appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
  }
}

function walkSpecs(node, suitePath, acc) {
  const path = [...suitePath, node.title].filter(Boolean);
  for (const spec of node.specs ?? []) {
    const failedResults = (spec.tests ?? []).flatMap((t) => t.results ?? []).filter((r) => r.status === "failed" || r.status === "timedOut");
    if (spec.ok === false || failedResults.length > 0) {
      acc.push({
        file: spec.file ?? "",
        title: spec.title ?? "",
        suite: path.join(" › "),
        errors: failedResults.flatMap((r) => (r.errors ?? []).map((e) => e.message ?? "")).filter(Boolean),
      });
    }
  }
  for (const child of node.suites ?? []) walkSpecs(child, path, acc);
}

function runTests() {
  log("running playwright against", BASE_URL);
  const run = spawnSync("npx", ["playwright", "test"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    env: { ...env, CI: "true", PLAYWRIGHT_BASE_URL: BASE_URL },
  });
  console.log(run.stdout?.split("\n").slice(-25).join("\n"));
  if (run.stderr) console.error(run.stderr?.split("\n").slice(-10).join("\n"));
  let parsed = null;
  try {
    parsed = JSON.parse(readFileSync("playwright-results.json", "utf8"));
  } catch (e) {
    log("could not parse playwright-results.json:", e.message);
  }
  const failures = [];
  if (parsed?.suites) parsed.suites.forEach((s) => walkSpecs(s, [], failures));
  return { exitCode: run.status, failures };
}

async function chat(system, user, maxTokens) {
  const headers = { "content-type": "application/json" };
  if (LLM_API_KEY) headers.Authorization = `Bearer ${LLM_API_KEY}`;
  const res = await fetch(`${LLM_BASE_URL}/v1/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: TRIAGE_MODEL,
      temperature: 0.2,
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

async function triage(failure) {
  if (!LLM_API_KEY && LLM_BASE_URL.includes("ollama.com")) return null;
  const messages = await Promise.all(
    failure.errors.slice(0, 2).map(async (err) => {
      const raw = await chat(
        "You triage E2E test failures on a Next.js app (CasePilot: case list, case detail with a copilot draft-generator, templates page). Respond with ONLY JSON: {\"root_cause_hypothesis\": string, \"severity\": \"blocker|major|minor\", \"suggested_fix\": string}. Be terse and concrete.",
        `Test: ${failure.suite} › ${failure.title}\nFile: ${failure.file}\nDeployment: ${BASE_URL}\n\nError:\n${err.slice(0, 3000)}`,
        600,
      );
      try {
        return JSON.parse(raw.replace(/```json|```/g, "").trim());
      } catch {
        return { root_cause_hypothesis: raw.slice(0, 500), severity: "major", suggested_fix: "" };
      }
    }),
  );
  return messages[0] ?? null;
}

async function jiraCall(path, opts) {
  const auth = `Basic ${Buffer.from(`${EMAIL}:${TOKEN}`).toString("base64")}`;
  const res = await fetch(`https://${SITE}/rest/api/3${path}`, {
    ...opts,
    headers: { Authorization: auth, "content-type": "application/json", accept: "application/json", ...(opts.headers ?? {}) },
  });
  if (!res.ok) throw new Error(`jira ${path} -> ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.status === 204 ? null : res.json();
}

async function searchBugs(title) {
  const jql = `project = "${PROJECT}" AND issuetype = "${BUG_TYPE}" AND statusCategory != Done AND summary ~ "${title.replace(/"/g, '\\"').slice(0, 40)}"`;
  const body = JSON.stringify({ jql, fields: ["key", "summary"], maxResults: 5 });
  try {
    return (await jiraCall("/search/jql", { method: "POST", body })).issues ?? [];
  } catch {
    try {
      return (await jiraCall(`/search?jql=${encodeURIComponent(jql)}&fields=key,summary&maxResults=5`, {})).issues ?? [];
    } catch (e) {
      log("search failed:", e.message);
      return [];
    }
  }
}

function adfDoc(blocks) {
  return { type: "doc", version: 1, content: blocks };
}
const p = (t) => ({ type: "paragraph", content: [{ type: "text", text: String(t).slice(0, 3000) }] });
const h = (t) => ({ type: "paragraph", content: [{ type: "text", text: t, marks: [{ type: "strong" }] }] });

async function fileBug(failure, triageResult, runUrl) {
  const summary = `[E2E][Bug] ${failure.title}`.slice(0, 250);
  const existing = await searchBugs(failure.title);
  const detail = [
    h("Failure"),
    p(`Test: ${failure.suite} › ${failure.title} (${failure.file})`),
    p(`Deployment: ${BASE_URL}`),
    p(`Latest occurrence: ${today}`),
    runUrl ? p(`Run: ${runUrl}`) : null,
    h("Error excerpt"),
    p((failure.errors[0] ?? "no message captured").slice(0, 2000)),
    triageResult ? h("Agent triage") : null,
    triageResult ? p(`Severity: ${triageResult.severity}`) : null,
    triageResult ? p(`Hypothesis: ${triageResult.root_cause_hypothesis}`) : null,
    triageResult && triageResult.suggested_fix ? p(`Suggested fix: ${triageResult.suggested_fix}`) : null,
  ].filter(Boolean);

  if (existing.length > 0) {
    const key = existing[0].key;
    await jiraCall(`/issue/${key}/comment`, { method: "POST", body: JSON.stringify({ body: adfDoc(detail) }) });
    log(`commented on existing bug ${key}`);
    return { key, deduped: true };
  }
  const fields = {
    project: { key: PROJECT },
    summary,
    issuetype: { name: BUG_TYPE },
    labels: ["e2e", "autonomous", ...(triageResult ? [triageResult.severity] : [])],
    description: adfDoc(detail),
  };
  const created = await jiraCall("/issue", { method: "POST", body: JSON.stringify({ fields }) });
  log(`created bug ${created.key}`);
  return { key: created.key, url: `https://${SITE}/browse/${created.key}`, deduped: false };
}

async function main() {
  const { failures } = runTests();
  log(`${failures.length} failing test(s)`);

  if (failures.length === 0) {
    writeOutput("date", today);
    writeOutput("failures", "0");
    writeOutput("branch", "");
    log("all green — nothing to file");
    return;
  }

  const runUrl =
    env.GITHUB_SERVER_URL && env.GITHUB_REPOSITORY && env.GITHUB_RUN_ID
      ? `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`
      : "";

  const rows = [];
  for (const f of failures.slice(0, 10)) {
    let t = null;
    try {
      t = await triage(f);
    } catch (e) {
      log("triage skipped:", e.message);
    }
    const ticket = SITE && TOKEN && PROJECT ? await fileBug(f, t, runUrl).catch((e) => ({ error: e.message })) : { key: "no-jira-creds" };
    rows.push({ failure: f, triage: t, ticket });
  }

  mkdirSync(outDir, { recursive: true });
  const report = `# E2E triage — ${today}

Deployment: ${BASE_URL}
${runUrl ? `\nWorkflow run: ${runUrl}` : ""}

${rows.length} failing test(s):

| Test | Severity | Ticket |
|---|---|---|
${rows
  .map(
    (r) =>
      `| ${r.failure.suite} › ${r.failure.title.replace(/\|/g, "\\|")} | ${r.triage?.severity ?? "untriaged"} | ${
        r.ticket?.url ? `[${r.ticket.key}](${r.ticket.url})` : r.ticket?.key ?? "n/a"
      } |`,
  )
  .join("\n")}

## Details

${rows
  .map(
    (r, i) => `### ${i + 1}. ${r.failure.suite} › ${r.failure.title}
- **File:** \`${r.failure.file}\`
- **Ticket:** ${r.ticket?.url ?? r.ticket?.key ?? "n/a"}${r.ticket?.deduped ? " (existing — comment added)" : ""}
- **Error:**
\`\`\`
${(r.failure.errors[0] ?? "").slice(0, 1200)}
\`\`\`
${r.triage ? `- **Agent triage:** ${r.triage.root_cause_hypothesis}\n- **Suggested fix:** ${r.triage.suggested_fix}` : ""}`,
  )
  .join("\n\n")}

---
*Filed autonomously by the E2E agent. Fix ownership goes to a human reviewer — nothing is merged without review.*
`;
  writeFileSync(`${outDir}/triage.md`, report);
  writeOutput("date", today);
  writeOutput("failures", String(failures.length));
  writeOutput("branch", `agent/e2e-${today}-${runId}`);
  writeOutput("report", `${outDir}/triage.md`);
  log(`done — triage at ${outDir}/triage.md`);
}

function guard() {
  if (!BASE_URL) {
    log("no PLAYWRIGHT_BASE_URL — skipping (nothing deployed yet)");
    writeOutput("date", today);
    writeOutput("failures", "0");
    writeOutput("branch", "");
    return false;
  }
  return true;
}

if (guard()) {
  await main().catch((e) => {
    log("fatal:", e);
    process.exit(0);
  });
}
