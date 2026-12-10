import { NextResponse } from "next/server";
import { TEMPLATES } from "@/lib/data";
import { appendSubmission, fakeSession, validateSubmission } from "@/lib/preflight";
import type { PreflightInput, PreflightMetadataInput } from "@/lib/preflight";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/preflight — deterministic form-spec preflight (no model in the loop).
 *
 * Accepts *metadata only*: pixel dimensions, byte counts, form edition dates,
 * signature page indices, fee amounts, and form field values. File bytes never
 * cross this boundary. Real artifacts require object storage (S3 / Vercel Blob)
 * with signed uploads, validation keyed by object key instead of client-reported
 * metadata — flagged as out of scope for the scaffold.
 *
 * Persistence goes through `appendSubmission` in `@/lib/preflight`, mirroring the
 * `form_submission(id, template_id, case_id, created_at, checks jsonb, status)`
 * table; the mock export is the only thing a DB adapter needs to replace.
 *
 * Results are advisory: nothing is ever auto-submitted to an agency portal, and
 * real filer PII (non-citizen documents) requires real auth — responses are
 * stamped `authRequired: true` and attributed to a fake session helper.
 */

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function asNumberArray(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value.map(asNumber).filter((n): n is number => n !== null);
}

function asFieldValues(value: unknown): Record<string, string> {
  if (typeof value !== "object" || value === null) return {};
  const out: Record<string, string> = {};
  for (const [key, raw] of Object.entries(value)) {
    if (typeof raw === "string") out[key] = raw;
    else if (typeof raw === "number" || typeof raw === "boolean") out[key] = String(raw);
  }
  return out;
}

function asMetadata(value: unknown): PreflightMetadataInput {
  const src = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  return {
    fileName: asString(src.fileName),
    mimeType: asString(src.mimeType),
    widthPx: asNumber(src.widthPx ?? src.photoWidthPx),
    heightPx: asNumber(src.heightPx ?? src.photoHeightPx),
    byteSize: asNumber(src.byteSize ?? src.fileBytes),
    editionDate: asString(src.editionDate),
    feeCents: asNumber(src.feeCents),
    signaturePages: asNumberArray(src.signaturePages),
  };
}

export async function POST(request: Request): Promise<NextResponse> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Malformed JSON body" }, { status: 400 });
  }

  if (typeof payload !== "object" || payload === null) {
    return NextResponse.json({ ok: false, error: "Expected a JSON object body" }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const templateId = asString(body.templateId);
  if (!templateId) {
    return NextResponse.json({ ok: false, error: "templateId is required" }, { status: 400 });
  }

  const template = TEMPLATES.find((t) => t.id === templateId);
  if (!template) {
    return NextResponse.json({ ok: false, error: `Unknown template: ${templateId}` }, { status: 404 });
  }

  const input: PreflightInput = {
    templateId: template.id,
    caseId: asString(body.caseId),
    metadata: asMetadata(body.metadata),
    fields: asFieldValues(body.fields),
  };

  const result = validateSubmission(input);
  const row = appendSubmission(input, result);

  return NextResponse.json(
    {
      ok: true,
      templateId: template.id,
      templateName: template.name,
      submissionId: row.id,
      createdAt: row.createdAt,
      status: result.status,
      summary: result.summary,
      checks: result.checks,
      session: fakeSession(),
      authRequired: true,
      advisory: true,
      storage: "metadata-only; no file bytes persisted (object storage required for real artifacts)",
    },
    { status: 200 },
  );
}
