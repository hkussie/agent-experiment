/**
 * Deterministic form-spec preflight for CasePilot.
 *
 * Everything here is pure metadata math — no model calls, no file bytes. This
 * module is the only place a DB adapter needs to replace: `appendSubmission`
 * mirrors a `form_submission(id, template_id, case_id, created_at, checks
 * jsonb, status)` insert, and the mock store below is process-local only.
 *
 * Results are advisory: nothing is auto-submitted to an agency portal, and real
 * filer PII requires real auth (the fake session helper is a placeholder).
 */

export type PreflightMetadataInput = {
  fileName: string | null;
  mimeType: string | null;
  widthPx: number | null;
  heightPx: number | null;
  byteSize: number | null;
  editionDate: string | null;
  feeCents: number | null;
  signaturePages: number[];
};

export type PreflightInput = {
  templateId: string;
  caseId: string | null;
  metadata: PreflightMetadataInput;
  fields: Record<string, string>;
};

export type PreflightCheckStatus = "pass" | "fail" | "skip";

export type PreflightCheck = {
  id: string;
  label: string;
  status: PreflightCheckStatus;
  detail: string;
};

export type PreflightResult = {
  status: "ready" | "blocked";
  summary: string;
  checks: PreflightCheck[];
};

export type FormSubmissionRow = {
  id: string;
  templateId: string;
  caseId: string | null;
  createdAt: string;
  checks: PreflightCheck[];
  status: "ready" | "blocked";
};

const MIN_PHOTO_PX = 600;
const MAX_PHOTO_PX = 1200;
const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_EDITION_AGE_YEARS = 5;
const MIN_FEE_CENTS = 0;
const MAX_STORED_SUBMISSIONS = 200;

function check(
  id: string,
  label: string,
  status: PreflightCheckStatus,
  detail: string,
): PreflightCheck {
  return { id, label, status, detail };
}

function validatePhotoDimensions(metadata: PreflightMetadataInput): PreflightCheck {
  const { widthPx, heightPx } = metadata;
  const label = "Photo dimensions";

  if (widthPx === null || heightPx === null) {
    return check("photo-dimensions", label, "skip", "No pixel dimensions reported for the attached image.");
  }
  if (widthPx <= 0 || heightPx <= 0 || !Number.isFinite(widthPx) || !Number.isFinite(heightPx)) {
    return check("photo-dimensions", label, "fail", `Invalid image size: ${widthPx}×${heightPx}px.`);
  }
  if (widthPx < MIN_PHOTO_PX || heightPx < MIN_PHOTO_PX) {
    return check(
      "photo-dimensions",
      label,
      "fail",
      `${widthPx}×${heightPx}px is below the ${MIN_PHOTO_PX}px minimum.`,
    );
  }
  if (widthPx > MAX_PHOTO_PX || heightPx > MAX_PHOTO_PX) {
    return check(
      "photo-dimensions",
      label,
      "fail",
      `${widthPx}×${heightPx}px exceeds the ${MAX_PHOTO_PX}px maximum.`,
    );
  }
  return check(
    "photo-dimensions",
    label,
    "pass",
    `${widthPx}×${heightPx}px fits the ${MIN_PHOTO_PX}–${MAX_PHOTO_PX}px window.`,
  );
}

function validateFileSize(metadata: PreflightMetadataInput): PreflightCheck {
  const label = "File size";
  const bytes = metadata.byteSize;

  if (bytes === null) {
    return check("file-size", label, "skip", "No byte size reported for the attached file.");
  }
  if (bytes <= 0 || !Number.isFinite(bytes)) {
    return check("file-size", label, "fail", `Invalid byte size: ${bytes}.`);
  }
  if (bytes > MAX_FILE_BYTES) {
    return check(
      "file-size",
      label,
      "fail",
      `${bytes} bytes exceeds the ${MAX_FILE_BYTES}-byte (2 MB) limit.`,
    );
  }
  return check("file-size", label, "pass", `${bytes} bytes is within the 2 MB limit.`);
}

function validateEditionDate(metadata: PreflightMetadataInput): PreflightCheck {
  const label = "Form edition date";
  const raw = metadata.editionDate;

  if (!raw) {
    return check("form-edition", label, "skip", "No form edition date reported.");
  }

  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) {
    return check("form-edition", label, "fail", `"${raw}" is not a valid ISO date.`);
  }

  const years = (Date.now() - parsed) / (365.25 * 24 * 60 * 60 * 1000);
  if (years < -0.05) {
    return check("form-edition", label, "fail", `Edition date ${raw} is in the future.`);
  }
  if (years > MAX_EDITION_AGE_YEARS) {
    return check(
      "form-edition",
      label,
      "fail",
      `Edition date ${raw} is older than ${MAX_EDITION_AGE_YEARS} years; use a current edition.`,
    );
  }
  return check("form-edition", label, "pass", `Edition date ${raw} is current.`);
}

function validateSignaturePages(metadata: PreflightMetadataInput): PreflightCheck {
  const label = "Signature pages";
  const pages = metadata.signaturePages;

  if (pages.length === 0) {
    return check("signature-page", label, "skip", "No signature page indices reported.");
  }
  const invalid = pages.find((page) => !Number.isInteger(page) || page < 0 || page > 500);
  if (invalid !== undefined) {
    return check("signature-page", label, "fail", `Invalid signature page index: ${invalid}.`);
  }
  return check(
    "signature-page",
    label,
    "pass",
    `Signature captured on page ${pages.join(", ")}.`,
  );
}

function validateFee(metadata: PreflightMetadataInput): PreflightCheck {
  const label = "Filing fee";
  const fee = metadata.feeCents;

  if (fee === null) {
    return check("fee-paid", label, "skip", "No fee amount reported.");
  }
  if (!Number.isFinite(fee) || fee < MIN_FEE_CENTS) {
    return check("fee-paid", label, "fail", `Invalid fee amount: ${fee} cents.`);
  }
  return check("fee-paid", label, "pass", `Fee of ${fee} cents recorded.`);
}

export function validateSubmission(input: PreflightInput): PreflightResult {
  const checks: PreflightCheck[] = [
    validatePhotoDimensions(input.metadata),
    validateFileSize(input.metadata),
    validateEditionDate(input.metadata),
    validateSignaturePages(input.metadata),
    validateFee(input.metadata),
  ];

  const failures = checks.filter((entry) => entry.status === "fail").length;
  const status: PreflightResult["status"] = failures > 0 ? "blocked" : "ready";
  const summary =
    failures > 0
      ? `${failures} of ${checks.length} checks need attention before filing.`
      : `All ${checks.length} deterministic checks passed.`;

  return { status, summary, checks };
}

function newId(): string {
  const scope = globalThis as { crypto?: { randomUUID?: () => string } };
  if (typeof scope.crypto?.randomUUID === "function") {
    return scope.crypto.randomUUID();
  }
  return `sub_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

type GlobalWithSubmissions = typeof globalThis & {
  __casepilotPreflightSubmissions?: FormSubmissionRow[];
};

const globalStore = globalThis as GlobalWithSubmissions;
const store: FormSubmissionRow[] = (globalStore.__casepilotPreflightSubmissions ??= []);

export function appendSubmission(input: PreflightInput, result: PreflightResult): FormSubmissionRow {
  const row: FormSubmissionRow = {
    id: newId(),
    templateId: input.templateId,
    caseId: input.caseId,
    createdAt: new Date().toISOString(),
    checks: result.checks,
    status: result.status,
  };

  store.push(row);
  if (store.length > MAX_STORED_SUBMISSIONS) {
    store.splice(0, store.length - MAX_STORED_SUBMISSIONS);
  }
  return row;
}

export function listSubmissions(): FormSubmissionRow[] {
  return [...store];
}

export function fakeSession() {
  return {
    userId: "demo-user",
    email: "demo@casepilot.local",
    name: "Demo Attorney",
    role: "attorney",
    authRequired: true as const,
    note: "Mock session — replace with real auth before handling filer PII.",
  };
}
