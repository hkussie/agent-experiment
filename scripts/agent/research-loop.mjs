import { writeFileSync, mkdirSync, appendFileSync, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname } from "node:path";
import { spawnSync } from "node:child_process";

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
const DRY_RUN = env.DRY_RUN === "1";
const MAX_BUILD_ATTEMPTS = 3;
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

function writeOutput(k, v) {
  if (DRY_RUN) return;
  if (process.env.GITHUB_OUTPUT && existsSync(process.env.GITHUB_OUTPUT)) {
    appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
  }
}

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
  const call = async () => {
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

function readArchitecture() {
  try {
    return readFileSync("ARCHITECTURE.md", "utf8");
  } catch {
    return "(ARCHITECTURE.md missing — keep changes minimal and conventional)";
  }
}

function fileTree(dir, acc = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return acc;
  }
  for (const name of entries) {
    if (name === "node_modules" || name === ".next" || name.startsWith(".")) continue;
    const full = `${dir}/${name}`;
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) fileTree(full, acc);
    else acc.push(full);
  }
  return acc;
}

function keyFilesContext() {
  const paths = ["src/lib/types.ts", "src/lib/data.ts", "src/lib/copilot.ts", "e2e/app.spec.ts", "playwright.config.ts"];
  return paths
    .map((p) => {
      try {
        return `--- ${p} ---\n${readFileSync(p, "utf8").slice(0, 9000)}`;
      } catch {
        return "";
      }
    })
    .filter(Boolean)
    .join("\n\n");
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

function jiraAuth() {
  if (DRY_RUN || !SITE || !EMAIL || !TOKEN || !PROJECT) return null;
  return `Basic ${Buffer.from(`${EMAIL}:${TOKEN}`).toString("base64")}`;
}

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
      h("Architectural requirements"),
      p(idea.architectural_requirements ?? "none"),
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

const ARCH_AWARENESS = `You have deep architectural awareness of the app you serve. Every suggestion must be grounded in the existing architecture and must explicitly state its backend/architectural implications: data model changes, persistence needs, API boundaries, migration path, and anything requiring substantial change (auth, database, queues, integrations). Vague product ideas without architectural grounding are rejected.`;

async function callLlmIdeas(sources, focus, arch) {
  const context = sources
    .map((s) => {
      let body = "";
      if (s.excerpt) body = s.excerpt;
      if (s.hits) body = s.hits.map((h) => `- ${h.title} (${h.points} pts, ${h.date?.slice(0, 10)}) ${h.url ?? ""}`).join("\n");
      return `## ${s.name}\n${body}`;
    })
    .join("\n\n");

  const system = `${ARCH_AWARENESS}

You are the research agent for CasePilot, a product implementing the "$15-an-Hour Expert" thesis: AI-backed web tools that let non-credentialed workers do expert casework in benefits, insurance claims, medical billing, and immigration paperwork. Find market signals and turn them into concrete, novel product ideas. Be specific and skeptical; cite evidence from the provided sources. Respond with ONLY a JSON array, no prose.

Current app architecture you must stay compatible with:

${arch.slice(0, 6000)}`;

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
  "architectural_requirements": "what substantial architectural change this needs (database, auth, queues, integrations) or 'none'; describe the data model if persistence is needed",
  "confidence": "low|medium|high"
}`;

  return chat(system, user, 8000);
}

const CODEGEN_RULES = `- files only under src/; tests only under e2e/ as NEW files (never modify e2e/app.spec.ts)
- no new npm dependencies; imports use the @/ alias
- TypeScript strict; must pass next build
- every interactive or tested element gets a data-testid attribute
- read case/template data through src/lib/data.ts exports only; new persistent-looking state goes behind a lib/ helper documenting its future storage shape
- keep each file under 120 lines`;

const PLAN_SYSTEM = `${ARCH_AWARENESS}

You plan a feature implementation for CasePilot (Next.js 15 App Router, TypeScript strict, Tailwind v4). Respond with ONLY a small JSON object, no prose, no fences:
{"feature_slug":"kebab-case-name","architecture_impact":"concrete backend/data-layer implications: data model, persistence, API boundaries, migration path","file_plan":["src/...","src/...","src/..."],"test_plan":["e2e/feature-<slug>.spec.ts"]}
Plan at most 3 source files plus 1 spec. Rules:
${CODEGEN_RULES}`;

const FILE_SYSTEM = `You write ONE source file for the CasePilot app (Next.js 15 App Router, TypeScript strict, Tailwind v4). Respond with the first line exactly:
PATH: <the file path>
then ONE fenced code block containing the COMPLETE file content, and nothing else. No prose outside the block. Rules:
${CODEGEN_RULES}`;

const SPEC_SYSTEM = `You write ONE Playwright spec for the CasePilot app (@playwright/test, baseURL configured by the runner, chromium). Cover the feature end to end using data-testid selectors that exist in the generated code. Respond with the first line exactly:
PATH: <the spec path>
then ONE fenced code block with the COMPLETE spec, and nothing else.`;

const FIX_SYSTEM = `You fix a failing Next.js/Playwright run for the CasePilot app. You receive previously written files and the error output. Respond ONLY with corrected files, each as:
PATH: <path>
then a fenced code block with the COMPLETE corrected file.
No prose. Change as little as possible beyond fixing the errors.`;

function parsePathAndCode(raw) {
  const m = raw.match(/PATH:\s*([^\s`]+)\s*\n+```[a-zA-Z]*\n([\s\S]*?)```/);
  if (!m) throw new Error(`unparseable PATH/fence response (first 150 chars): ${raw.slice(0, 150)}`);
  return { path: m[1].replace(/`/g, "").trim(), content: m[2] };
}

function parseAllPathAndCode(raw) {
  const out = [];
  const re = /PATH:\s*([^\s`]+)\s*\n+```[a-zA-Z]*\n([\s\S]*?)```/g;
  let m;
  while ((m = re.exec(raw)) !== null) out.push({ path: m[1].replace(/`/g, "").trim(), content: m[2] });
  if (out.length === 0) throw new Error(`no PATH/fence blocks found (first 150 chars): ${raw.slice(0, 150)}`);
  return out;
}

async function chatPathBlock(system, user, maxTokens) {
  let lastErr;
  for (let i = 0; i < 2; i++) {
    const raw = await chat(system, i === 0 ? user : `${user}\n\nIMPORTANT: respond EXACTLY in the required PATH + fenced code block format. No prose. Keep code under 120 lines.`, maxTokens);
    try {
      return parsePathAndCode(raw);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

function safeWrite(path, content) {
  const normalized = path.replace(/^\.\//, "");
  if (!normalized.startsWith("src/") && !normalized.startsWith("e2e/")) {
    log("refusing write outside src/ or e2e/:", path);
    return false;
  }
  if (normalized.startsWith("e2e/") && existsSync(normalized) && !normalized.startsWith("e2e/feature-")) {
    log("refusing overwrite of protected spec:", normalized);
    return false;
  }
  mkdirSync(dirname(normalized), { recursive: true });
  writeFileSync(normalized, content);
  return true;
}

function applyGen(gen) {
  const files = [];
  const tests = [];
  for (const f of gen.files ?? []) {
    if (safeWrite(f.path, f.content ?? "")) files.push(f.path);
  }
  for (const t of gen.tests ?? []) {
    if (safeWrite(t.path, t.content ?? "")) tests.push(t.path);
  }
  return { files, tests };
}

function buildOnce() {
  const r = spawnSync("npm", ["run", "build"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    timeout: 9 * 60 * 1000,
    env: { ...process.env, CI: "" },
  });
  return { ok: r.status === 0, output: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
}

function fixFiles(failOutput, writtenFiles) {
  const contents = writtenFiles
    .map((p) => {
      try {
        return `--- ${p} ---\n${readFileSync(p, "utf8").slice(0, 9000)}`;
      } catch {
        return `--- ${p} --- (missing)`;
      }
    })
    .join("\n\n");
  return chat(
    FIX_SYSTEM,
    `Build failed. Error output (tail):\n\n${failOutput.slice(-3500)}\n\nFiles you wrote:\n\n${contents}\n\nReturn the corrected full files in the PATH + fenced code block format.`,
    12000,
  );
}

function walkSpecs(node, suitePath, acc) {
  const path = [...suitePath, node.title].filter(Boolean);
  for (const spec of node.specs ?? []) {
    const failedResults = (spec.tests ?? []).flatMap((t) => t.results ?? []).filter((r) => r.status === "failed" || r.status === "timedOut");
    const errors = failedResults.flatMap((r) => (r.errors ?? []).map((e) => e.message ?? "")).filter(Boolean);
    acc.all.push({ file: spec.file ?? "", title: spec.title ?? "", ok: spec.ok !== false && failedResults.length === 0 });
    if (spec.ok === false || failedResults.length > 0) {
      acc.failures.push({ file: spec.file ?? "", title: spec.title ?? "", suite: path.join(" › "), errors });
    }
  }
  for (const child of node.suites ?? []) walkSpecs(child, path, acc);
}

function parsePlaywrightResults() {
  try {
    const parsed = JSON.parse(readFileSync("playwright-results.json", "utf8"));
    const acc = { all: [], failures: [] };
    for (const s of parsed.suites ?? []) walkSpecs(s, [], acc);
    return acc;
  } catch {
    return null;
  }
}

async function codegenForIdea(idea, arch, tree, keys) {
  const baseUser = `ARCHITECTURE DOC:\n${arch.slice(0, 6000)}\n\nFILE TREE:\n${tree.join("\n")}\n\nKEY FILES:\n${keys}\n\nIDEA TO IMPLEMENT:\n${JSON.stringify(idea, null, 2)}`;

  let plan;
  let planErr;
  for (let i = 0; i < 2; i++) {
    const raw = await chat(PLAN_SYSTEM, i === 0 ? baseUser : `${baseUser}\n\nReturn ONLY the small plan JSON object. No prose, no fences.`, 2500);
    try {
      plan = tryParseJson(raw);
      break;
    } catch (e) {
      planErr = e;
    }
  }
  if (!plan) throw planErr ?? new Error("plan generation failed");
  const slug = String(plan.feature_slug || "feature").replace(/[^a-z0-9-]/gi, "-").toLowerCase();

  const files = [];
  for (const path of (plan.file_plan ?? []).slice(0, 3)) {
    try {
      const f = await chatPathBlock(FILE_SYSTEM, `${baseUser}\n\nPLAN:\n${JSON.stringify(plan)}\n\nWrite the COMPLETE content for exactly this file: ${path}`, 8000);
      files.push(f);
    } catch (e) {
      log("file gen failed for", path, "—", e.message);
    }
  }

  const tests = [];
  try {
    const specPath = (plan.test_plan ?? [])[0] ?? `e2e/feature-${slug}.spec.ts`;
    const t = await chatPathBlock(
      SPEC_SYSTEM,
      `${baseUser}\n\nPLAN:\n${JSON.stringify(plan)}\n\nGenerated files so far:\n${files.map((f) => `--- ${f.path} ---\n${f.content.slice(0, 4000)}`).join("\n\n")}\n\nWrite the Playwright spec at exactly this path: ${specPath}`,
      6000,
    );
    tests.push({ path: t.path.startsWith("e2e/") ? t.path : specPath, content: t.content });
  } catch (e) {
    log("spec gen failed:", e.message);
  }

  const applied = applyGen({ files, tests });
  log(`plan "${slug}": ${applied.files.length} file(s), ${applied.tests.length} spec(s) written`);
  return { ...applied, slug, plan };
}

function runSuite() {
  const r = spawnSync("npx", ["playwright", "test"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    timeout: 12 * 60 * 1000,
    env: { ...process.env, CI: "true" },
  });
  log("playwright exit:", r.status);
  const results = parsePlaywrightResults();
  if (!results) log("warning: could not parse playwright-results.json");
  return results;
}

function base(p) {
  return String(p).split("/").pop();
}

function mySpecStatus(results, myPaths) {
  if (!results) return { ok: false, ran: false, failures: [{ title: "results unparseable — see workflow artifacts" }] };
  const mine = new Set(myPaths.map(base));
  const ran = [...mine].every((f) => results.all.some((s) => base(s.file) === f));
  const failures = results.failures.filter((s) => mine.has(base(s.file)));
  return { ok: ran && failures.length === 0, ran, failures };
}

async function specFixRound(failing, featureFiles) {
  const specContents = [...new Set(failing.map((f) => f.file))]
    .map((file) => {
      try {
        return `--- ${file} ---\n${readFileSync(file, "utf8").slice(0, 9000)}`;
      } catch {
        return `--- ${file} --- (missing)`;
      }
    })
    .join("\n\n");
  const sources = featureFiles
    .map((file) => {
      try {
        return `--- ${file} ---\n${readFileSync(file, "utf8").slice(0, 6000)}`;
      } catch {
        return "";
      }
    })
    .filter(Boolean)
    .join("\n\n");
  const failureText = failing
    .map((f) => `SPEC ${f.file}\nTEST: ${f.suite} › ${f.title}\nERROR:\n${(f.errors?.[0] ?? "").slice(0, 1500)}`)
    .join("\n\n");
  const raw = await chat(
    FIX_SYSTEM,
    `These Playwright specs fail against the feature they cover.\n\nFAILURES:\n${failureText}\n\nSPECS:\n${specContents}\n\nFEATURE SOURCES:\n${sources}\n\nReturn every corrected file in the PATH + fenced code block format. You may fix the spec, the feature source, or both — keep changes minimal.`,
    12000,
  );
  for (const f of parseAllPathAndCode(raw)) safeWrite(f.path, f.content);
}

async function verifyIdea(idea, applied) {
  let buildOk = false;
  let attempts = 0;
  let lastOutput = "";
  while (attempts < MAX_BUILD_ATTEMPTS) {
    attempts++;
    const b = buildOnce();
    if (b.ok) {
      buildOk = true;
      break;
    }
    lastOutput = b.output;
    log(`build attempt ${attempts} failed for "${idea.title}"`);
    if (attempts < MAX_BUILD_ATTEMPTS) {
      try {
        const fixRaw = await fixFiles(lastOutput, applied.files);
        for (const f of parseAllPathAndCode(fixRaw)) safeWrite(f.path, f.content);
      } catch (e) {
        log("fix round failed:", e.message);
        break;
      }
    }
  }

  let tests = { written: applied.tests.length, ok: null, failing: [], fixRounds: 0 };
  if (applied.tests.length > 0 && buildOk) {
    let st = mySpecStatus(runSuite(), applied.tests);
    if (!st.ok) {
      log(`spec failures for "${idea.title}" — attempting one spec-fix round`);
      try {
        await specFixRound(st.failures, applied.files);
        tests.fixRounds = 1;
        st = mySpecStatus(runSuite(), applied.tests);
      } catch (e) {
        log("spec-fix round failed:", e.message);
      }
    }
    tests = { ...tests, ok: st.ok, failing: st.failures.map((f) => `${f.suite} › ${f.title}`) };
  }
  return { buildOk, attempts, tests };
}

async function main() {
  if (!LLM_API_KEY && LLM_BASE_URL.includes("ollama.com")) {
    log("no LLM_API_KEY for Ollama cloud — exiting");
    return;
  }
  const focus = process.argv[2] || "";
  const arch = readArchitecture();
  log("gathering sources…");
  const sources = await gatherSources(focus);
  log("calling LLM for ideas…");
  const ideas = tryParseJson(await callLlmIdeas(sources, focus, arch));
  log(`${ideas.length} idea(s)`);

  const auth = jiraAuth();
  if (!auth && !DRY_RUN) log("Atlassian secrets missing — tickets will NOT be filed");

  const filed = [];
  for (const idea of ideas) {
    let ticket = null;
    if (auth) {
      try {
        ticket = await createIssue(auth, idea);
      } catch (e) {
        log("ticket failed:", e.message);
      }
    }
    filed.push({ idea, ticket });
  }

  const manifests = [];
  for (const { idea, ticket } of filed) {
    try {
      log("codegen for:", idea.title);
      const tree = fileTree("src").concat(fileTree("e2e"));
      const keys = keyFilesContext();
      const applied = await codegenForIdea(idea, arch, tree, keys);
      if (applied.files.length === 0 && applied.tests.length === 0) {
        manifests.push({ idea, ticket, status: "no writable code produced" });
        continue;
      }
      const verification = await verifyIdea(idea, applied);
      manifests.push({
        idea,
        ticket,
        status: "implemented",
        files: applied.files,
        tests: applied.tests,
        verification,
      });
    } catch (e) {
      log("codegen failed for", idea.title, e.message);
      manifests.push({ idea, ticket, status: `codegen failed: ${e.message.slice(0, 200)}` });
    }
  }

  const convergence = { ran: false, failuresBefore: [], failuresAfter: [] };
  const implemented = manifests.filter((m) => m.status === "implemented");
  const allSpecs = implemented.flatMap((m) => m.tests);
  if (allSpecs.length > 0) {
    log("convergence pass: full-suite run over all generated features");
    convergence.ran = true;
    let finalResults = runSuite();
    let st = mySpecStatus(finalResults, allSpecs);
    convergence.failuresBefore = st.failures.map((f) => `${f.suite} › ${f.title}`);
    if (!st.ok) {
      log("cross-feature failures — one global fix round");
      try {
        const allFiles = implemented.flatMap((m) => m.files);
        await specFixRound(st.failures, allFiles);
        finalResults = runSuite();
        st = mySpecStatus(finalResults, allSpecs);
      } catch (e) {
        log("global fix round failed:", e.message);
      }
    }
    convergence.failuresAfter = st.failures.map((f) => `${f.suite} › ${f.title}`);
    for (const m of implemented) {
      const final = mySpecStatus(finalResults, m.tests);
      m.verification = {
        ...m.verification,
        tests: { written: m.tests.length, ok: final.ok, failing: final.failures.map((f) => `${f.suite} › ${f.title}`), fixRounds: m.verification.tests.fixRounds },
      };
    }
  }

  mkdirSync(outDir, { recursive: true });
  const sourcesMd = sources.map((s) => (s.hits ? `| ${s.name} | ${s.hits.length} hits |` : `| ${s.name} | — |`)).join("\n");
  const ideasMd = filed
    .map(
      (f, i) => `### ${i + 1}. ${f.idea.title} ${f.ticket ? `([${f.ticket.key}](${f.ticket.url}))` : "_(no ticket filed)_"}
- **Hypothesis:** ${f.idea.hypothesis}
- **Evidence:** ${(f.idea.evidence ?? []).map((e) => e.replace(/\|/g, "\\|")).join("; ")}
- **Customer:** ${f.idea.customer}
- **Next experiment:** ${f.idea.next_experiment}
- **Architectural requirements:** ${f.idea.architectural_requirements ?? "none stated"}
- **Confidence:** ${f.idea.confidence}`,
    )
    .join("\n\n");

  const codeMd = manifests
    .map((m) => {
      if (m.status !== "implemented") {
        return `### ${m.idea.title}\nStatus: **${m.status}** — no verified code in this PR; see ticket for the idea.`;
      }
      const v = m.verification;
      const e2eLine =
        v.tests.written === 0
          ? "no spec generated"
          : v.tests.ok === true
            ? "✅ all generated specs pass"
            : v.tests.failing.length > 0
              ? `❌ ${v.tests.failing.length} failing — see artifacts`
              : "❌ could not verify — see artifacts";
      return `### ${m.idea.title}
- **Feature files:** ${m.files.map((f) => `\`${f}\``).join(", ")}
- **Test specs:** ${m.tests.map((f) => `\`${f}\``).join(", ")}
- **Build:** ${v.buildOk ? "✅ passes (`next build`)" : `❌ failed after ${v.attempts} attempt(s)`}
- **E2E:** ${e2eLine}
- **Architecture impact:** ${m.idea.architectural_requirements ?? "none stated"}`;
    })
    .join("\n\n");

  const report = `# Market scan — ${today}

${focus ? `Focus: ${focus}\n` : ""}
Run by the research + codegen agent. Sources consulted:

| Source | Result |
|---|---|
${sourcesMd}

## Ideas

${ideasMd}

## Generated feature code (verification)

${codeMd}

## Convergence

${convergence.ran ? (convergence.failuresAfter.length === 0 ? "Final full-suite run over every generated feature spec: **✅ all green**." : `Final full-suite run: **❌ ${convergence.failuresAfter.length} failing**${convergence.failuresBefore.length > convergence.failuresAfter.length ? ` (down from ${convergence.failuresBefore.length} before the global fix round)` : ""}:\n${convergence.failuresAfter.map((f) => `- ${f}`).join("\n")}`) : "No convergence run (no generated specs)."}

---
*This report was produced autonomously. Ideas are filed as Jira tickets for triage; the code above is generated by the agent and verified by build + E2E — humans close the loop on both.*
`;
  writeFileSync(`${outDir}/report.md`, report);
  writeFileSync(
    `${outDir}/findings.json`,
    JSON.stringify({ date: today, sources, ideas: filed, manifests }, null, 2),
  );

  const prBody = `${report}

## Reviewer notes

- Playwright ran with screenshots and video enabled for every feature — they are attached to this workflow run as the \`feature-e2e-artifacts\` artifact.
- Generated code landed only under \`src/\` and \`e2e/\` (path-whitelisted), with no new dependencies.
- Nothing here merges without human review (AGENTS.md contract).
`;
  writeFileSync(`${outDir}/pr-body.md`, prBody);

  writeOutput("date", today);
  writeOutput("branch", `agent/research-${today}-${runId}`);
  writeOutput("report", `${outDir}/report.md`);
  writeOutput("prbody", `${outDir}/pr-body.md`);
  log(`done: ${filed.length} idea(s), ${manifests.filter((m) => m.status === "implemented").length} codegen'd, report at ${outDir}/report.md`);
}

main().catch((e) => {
  log("fatal:", e);
  process.exit(0);
});
