import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { CASES, TEMPLATES } from "@/lib/data";
import type { Case, Template } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export type Citation = { id: string; line: number; text: string };

export type DefenseMemo = {
  suggestedCode: string;
  codeLabel: string;
  downcode: boolean;
  downcodeReason: string | null;
  rationale: string;
  citations: Citation[];
  outstanding: string[];
  memo: string;
};

export type DraftArtifact = {
  id: string;
  caseId: string;
  model: string;
  promptHash: string;
  outputJson: DefenseMemo;
  createdAt: string;
  acceptedAt: string | null;
  editedDiff: string | null;
  reviewerId: string;
};

/**
 * In-memory artifact store. Future storage shape (auth required — PHI):
 *   draft_artifact(id pk, case_id fk -> case, prompt_hash text indexed, model text,
 *                  output_json jsonb, created_at timestamptz, accepted_at timestamptz,
 *                  edited_diff text, reviewer_id text)
 *   index: (case_id, prompt_hash) so edited_diff accrues as eval data.
 * Never persist raw note text: only promptHash + redacted excerpt.
 * This array moves behind the src/lib/data.ts adapter unchanged; batch audit
 * across a caseload needs background jobs/queues and is out of scope.
 */
const DRAFT_ARTIFACTS: DraftArtifact[] = [];

const CODE_LADDER = ["99211", "99212", "99213", "99214", "99215"];
const CODE_LABELS = [
  "E/M level 1 — minimal",
  "E/M level 2 — straightforward",
  "E/M level 3 — low complexity",
  "E/M level 4 — moderate complexity",
  "E/M level 5 — high complexity",
];
const BASE_LEVEL: Record<Case["category"], number> = {
  benefits: 2,
  insurance: 3,
  medical_billing: 1,
  immigration: 4,
};

// Helper (not a route export — route files may only export handlers/config).
function artifactsForCase(caseId: string): DraftArtifact[] {
  return DRAFT_ARTIFACTS.filter((a) => a.caseId === caseId);
}

function redact(text: string): string {
  return text.replace(/\b\d{4,}\b/g, "[redacted-id]").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[redacted-email]");
}

function buildPrompt(c: Case, template: Template): string {
  return redact(
    [
      `Template: ${template.name}`,
      `Template body:\n${template.body}`,
      `Case: ${c.title}`,
      `Applicant: ${c.applicant}`,
      `Category: ${c.category}`,
      `Note summary: ${c.summary}`,
      `Completed: ${c.checklist.filter((i) => i.done).map((i) => i.label).join("; ") || "none"}`,
      `Outstanding: ${c.checklist.filter((i) => !i.done).map((i) => i.label).join("; ") || "none"}`,
      "Return JSON {suggestedCode, codeLabel, downcode, downcodeReason, rationale, citations:[{id,line,text}], outstanding:[string]} citing note lines.",
    ].join("\n\n"),
  );
}

// Helper (not a route export — route files may only export handlers/config).
function buildDeterministicMemo(c: Case, template: Template): DefenseMemo {
  const outstanding = c.checklist.filter((i) => !i.done).map((i) => i.label);
  const base = BASE_LEVEL[c.category];
  const downcode = outstanding.length > 0;
  const level = downcode ? Math.max(0, base - 1) : base;
  const citations = c.summary
    .split(". ")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((text, i) => ({ id: `note-L${i + 1}`, line: i + 1, text }));

  const downcodeReason = downcode
    ? `Note does not support level ${base + 1}: ${outstanding.length} documented element(s) missing (${outstanding
        .slice(0, 2)
        .join("; ")}).`
    : null;

  const rationale = `Drafted from ${template.name}. ${
    downcode
      ? "Downcoded because the note lacks support for the billed level."
      : "All checklist elements are documented; level is supported by the cited lines."
  }`;

  const suggestedCode = CODE_LADDER[level];
  const codeLabel = CODE_LABELS[level];

  const memo = [
    `${template.name.toUpperCase()} — DEFENSE MEMO (proposal)`,
    ``,
    `Proposed code: ${suggestedCode} (${codeLabel})`,
    `Template: ${template.id}`,
    ``,
    `LINE-CITED SUPPORT`,
    ...citations.map((cit) => `[${cit.line}] (note) ${cit.text}`),
    ``,
    `ASSESSMENT`,
    downcode && downcodeReason
      ? `DOWNCODE RECOMMENDED: ${CODE_LADDER[base]} -> ${suggestedCode}. ${downcodeReason}`
      : `Documentation supports the proposed level; no unsupported element found.`,
    downcode ? `Outstanding: ${outstanding.join("; ")}` : ``,
    ``,
    `STATUS: draft only — a human biller reviews, edits and accepts. Nothing is submitted.`,
  ]
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
    .join("\n");

  return {
    suggestedCode,
    codeLabel,
    downcode,
    downcodeReason,
    rationale,
    citations,
    outstanding,
    memo,
  };
}

type LlmChoice = { choices?: { message?: { content?: string } }[] };

async function callOllama(prompt: string, model: string): Promise<DefenseMemo | null> {
  const base = process.env.OLLAMA_BASE_URL;
  const key = process.env.OLLAMA_API_KEY;
  if (!base || !key) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${base.replace(/\/+$/, "")}/v1/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "You are a documentation auditor. Cite note lines. Never submit anything." },
          { role: "user", content: prompt },
        ],
      }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as LlmChoice;
    const content = json.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(content) as Partial<DefenseMemo>;
    if (!parsed || typeof parsed !== "object") return null;
    if (typeof parsed.suggestedCode !== "string" || !parsed.suggestedCode) return null;
    return {
      suggestedCode: parsed.suggestedCode,
      codeLabel: typeof parsed.codeLabel === "string" ? parsed.codeLabel : "",
      downcode: Boolean(parsed.downcode),
      downcodeReason: typeof parsed.downcodeReason === "string" ? parsed.downcodeReason : null,
      rationale: typeof parsed.rationale === "string" ? parsed.rationale : "",
      citations: Array.isArray(parsed.citations)
        ? parsed.citations.filter(
            (cit): cit is Citation =>
              Boolean(cit) &&
              typeof cit.id === "string" &&
              typeof cit.line === "number" &&
              typeof cit.text === "string",
          )
        : [],
      outstanding: Array.isArray(parsed.outstanding)
        ? parsed.outstanding.filter((item): item is string => typeof item === "string")
        : [],
      memo: typeof parsed.memo === "string" ? parsed.memo : "",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function POST(req: Request) {
  let body: { caseId?: string; templateId?: string; reviewerId?: string } | null = null;
  try {
    body = await req.json();
  } catch {
    body = null;
  }

  const caseId = body?.caseId;
  const record = caseId ? CASES.find((c) => c.id === caseId) : undefined;
  if (!record) {
    return NextResponse.json({ error: "case_not_found" }, { status: 404 });
  }

  const template =
    (body?.templateId ? TEMPLATES.find((t) => t.id === body?.templateId) : undefined) ?? TEMPLATES[0];
  if (!template) {
    return NextResponse.json({ error: "template_not_found" }, { status: 404 });
  }

  const model = process.env.OLLAMA_MODEL ?? "stub-deterministic-v1";
  const prompt = buildPrompt(record, template);

  let memo: DefenseMemo | null = await callOllama(prompt, model);
  if (!memo || !memo.memo) {
    memo = buildDeterministicMemo(record, template);
  }

  const promptHash = createHash("sha256").update(prompt).digest("hex").slice(0, 16);
  const artifact: DraftArtifact = {
    id: `draft-${record.id}-${promptHash}-${DRAFT_ARTIFACTS.length + 1}`,
    caseId: record.id,
    model,
    promptHash,
    outputJson: memo,
    createdAt: new Date().toISOString(),
    acceptedAt: null,
    editedDiff: null,
    reviewerId: body?.reviewerId ?? "local-preview",
  };
  DRAFT_ARTIFACTS.push(artifact);

  return NextResponse.json(artifact);
}
