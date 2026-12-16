/**
 * Denial → appeal packet builder + citation ledger (stub adapter for a Postgres repo).
 *
 * Case/template reads stay in `@/lib/data.ts`; denial-specific state lives here so the seed
 * arrays can be swapped behind the same exports. `@/lib/copilot.ts` stays untouched: this
 * module returns structured segments ({ text, citationId, confidence }), never a prose blob.
 *
 * FUTURE STORAGE SHAPE (per-tenant via RLS; AUTH REQUIRED — EOBs are PHI):
 *   denials(id pk, case_id fk cases, payer, denial_code, eob_blob_key, received_at)
 *   policy_versions(id pk, payer, policy_no, version int, effective_at date, blob_key)
 *   appeals(id pk, case_id fk, template_id fk templates, status enum, created_by uuid)
 *   citations(id pk, appeal_id fk cascade, policy_version_id fk, page int, quote, confidence)
 *   audit_log(id bigserial, actor_id uuid, appeal_id uuid, action text, at timestamptz) -- append-only
 * Swap point: POST src/app/api/appeals/route.ts (+ POST /citations), enforced server-side.
 * Out of scope: PDF upload / OCR / embed queue + pgvector index over policy_versions.
 */
import { CASES, TEMPLATES } from "@/lib/data";
import type { Case } from "./types";

export type Confidence = "draft" | "review_recommended";
export type AppealStatus = "draft" | "reviewed" | "sent_manually";

export type Denial = { id: string; caseId: string; payer: string; denialCode: string; reason: string; eobBlobKey: string; receivedAt: string };
export type PolicyVersion = { id: string; payer: string; policyNo: string; version: number; effectiveAt: string; excerpt: string; blobKey: string };
export type Citation = { id: string; appealId: string; policyVersionId: string; page: number; quote: string; confidence: Confidence };
export type AppealSegment = { id: string; text: string; citationId: string | null; confidence: Confidence };
export type AppealPacket = { id: string; caseId: string; templateId: string; status: AppealStatus; createdBy: string; createdAt: string; segments: AppealSegment[] };
export type AuditEntry = { id: string; actorId: string; appealId: string; action: string; at: string };

export const FAKE_ACTOR = "user-demo-analyst";

export const DENIALS: Denial[] = [
  { id: "den-8801", caseId: "case-1043", payer: "BlueShield", denialCode: "EX-7.2", reason: "Policy exclusion 7.2 cited for physical therapy coverage", eobBlobKey: "eob/case-1043.pdf", receivedAt: "2026-11-27" },
  { id: "den-8802", caseId: "case-1044", payer: "MediCal PPO", denialCode: "M54", reason: "Batch rejected over modifier 54 usage", eobBlobKey: "eob/case-1044.pdf", receivedAt: "2026-11-29" },
];

export const POLICY_VERSIONS: PolicyVersion[] = [
  { id: "pv-1", payer: "BlueShield", policyNo: "88-2091", version: 3, effectiveAt: "2026-01-01", excerpt: "Exclusion 7.2 applies only to experimental modalities; medically necessary maintenance therapy is covered when documented.", blobKey: "policy/88-2091-v3.pdf" },
  { id: "pv-2", payer: "MediCal PPO", policyNo: "MC-4471", version: 2, effectiveAt: "2026-03-01", excerpt: "Modifier 54 is valid for surgical-only claims; split billing requires modifier 55 on the post-operative line.", blobKey: "policy/mc-4471-v2.pdf" },
];

let seq = 0;
const appeals = new Map<string, AppealPacket>();
const ledger = new Map<string, Citation[]>();
const audit: AuditEntry[] = [];

function log(actorId: string, appealId: string, action: string) {
  audit.push({ id: `aud-${++seq}`, actorId, appealId, action, at: new Date().toISOString() });
}

export function listDenials(caseId: string): Denial[] { return DENIALS.filter((d) => d.caseId === caseId); }
export function listPolicyVersions(): PolicyVersion[] { return POLICY_VERSIONS; }
export function findPolicyVersion(id: string): PolicyVersion | undefined { return POLICY_VERSIONS.find((p) => p.id === id); }
export function getLedger(appealId: string): Citation[] { return ledger.get(appealId) ?? []; }
export function getAuditLog(appealId: string): AuditEntry[] { return audit.filter((e) => e.appealId === appealId); }
export function getAppeal(appealId: string): AppealPacket | undefined { return appeals.get(appealId); }

function makeCitation(appealId: string, p: PolicyVersion, quote: string, confidence: Confidence): Citation {
  const citation: Citation = { id: `cit-${++seq}`, appealId, policyVersionId: p.id, page: 1, quote: quote.slice(0, 180), confidence };
  ledger.set(appealId, [...(ledger.get(appealId) ?? []), citation]);
  return citation;
}

export function buildAppealPacket(caseId: string, templateId?: string, actorId = FAKE_ACTOR): AppealPacket {
  const existing = appeals.get(`appeal-${caseId}`);
  if (existing) return existing;
  const c: Case | undefined = CASES.find((x) => x.id === caseId);
  if (!c) throw new Error(`Unknown case: ${caseId}`);
  const template = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES.find((t) => t.category === c.category) ?? TEMPLATES[0];
  const denial = listDenials(caseId)[0];
  const policy = (denial && POLICY_VERSIONS.find((p) => p.payer === denial.payer)) ?? POLICY_VERSIONS[0];
  if (!template || !policy) throw new Error("Missing template or policy corpus");
  const packet: AppealPacket = { id: `appeal-${caseId}`, caseId, templateId: template.id, status: "draft", createdBy: actorId, createdAt: new Date().toISOString(), segments: [] };
  const cite = (text: string, quote: string, confidence: Confidence): AppealSegment => {
    const cit = makeCitation(packet.id, policy, quote, confidence);
    return { id: `seg-${++seq}`, text, citationId: cit.id, confidence };
  };
  const done = c.checklist.filter((i) => i.done).map((i) => `- ${i.label}`).join("\n") || "- none yet";
  const open = c.checklist.filter((i) => !i.done).map((i) => i.label).join("; ");
  packet.segments = [
    cite(`${template.name} — ${c.applicant}`, policy.excerpt, "review_recommended"),
    cite(`Denial rebutted: ${denial?.denialCode ?? "n/a"} — ${denial?.reason ?? "no EOB on file"}.`, policy.excerpt, "review_recommended"),
    cite(`Evidence attached:\n${done}`, policy.excerpt, "draft"),
    { id: `seg-${++seq}`, text: `Requested remedy: reverse the denial and reprocess under ${policy.policyNo} v${policy.version}.${open ? ` Outstanding: ${open}.` : ""}`, citationId: null, confidence: "draft" },
  ];
  appeals.set(packet.id, packet);
  log(actorId, packet.id, "appeal.assembled");
  return packet;
}

export function appendCitation(appealId: string, input: { policyVersionId: string; page: number; quote: string; confidence: Confidence }, actorId = FAKE_ACTOR): Citation {
  const p = findPolicyVersion(input.policyVersionId);
  if (!p) throw new Error(`Unknown policy version: ${input.policyVersionId}`);
  const citation: Citation = { id: `cit-${++seq}`, appealId, policyVersionId: p.id, page: input.page, quote: input.quote.slice(0, 180), confidence: input.confidence };
  ledger.set(appealId, [...(ledger.get(appealId) ?? []), citation]);
  log(actorId, appealId, "citation.added");
  return citation;
}

export function setAppealStatus(appealId: string, status: AppealStatus, actorId = FAKE_ACTOR): AppealPacket {
  const packet = appeals.get(appealId);
  if (!packet) throw new Error(`Unknown appeal: ${appealId}`);
  const next = { ...packet, status };
  appeals.set(appealId, next);
  log(actorId, appealId, `appeal.status:${status}`); // sending stays manual; never auto-submitted
  return next;
}

export function recordView(appealId: string, actorId = FAKE_ACTOR) { log(actorId, appealId, "appeal.viewed"); }
