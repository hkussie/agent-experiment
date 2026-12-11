/**
 * Form-spec linter domain model.
 *
 * Future storage shape (Postgres — mock arrays below stand in for these tables):
 *   form_specs(id pk, form_id, edition, jurisdiction, effective_from, effective_to,
 *              fields jsonb, evidence_requirements jsonb, file_specs jsonb)
 *     -- append-only; supersession is expressed by effective_to, rows are never updated.
 *   packets(id pk, case_id fk -> cases.id, form_spec_id fk -> form_specs.id,
 *           pinned_edition, fee_paid_cents, client_id)
 *     -- pins formSpecId + pinnedEdition at creation; never joins to "latest edition".
 *   packet_items(id pk, packet_id fk -> packets.id, doc_type, present, width_px, height_px,
 *                mime_type, language, translation_present)
 *   Index: form_specs(form_id, effective_to).
 *
 * File content is metadata-only here (docType + declared conformance). Storing photos or
 * packet contents needs object storage, encryption-at-rest, signed URLs and a retention
 * policy — deliberately not built in the scaffold.
 *
 * Packets carry a `clientId` claim from the fake session helper in src/lib/; callers must
 * filter PACKETS by it. Auth is required before this ships with real data.
 */

export type FormField = {
  key: string;
  label: string;
  required: boolean;
};

export type EvidenceRequirement = {
  docType: string;
  label: string;
  requiresTranslation: boolean;
};

export type FileSpec = {
  docType: string;
  mimeTypes: string[];
  minWidthPx: number;
  maxWidthPx: number;
  minHeightPx: number;
  maxHeightPx: number;
  maxBytes: number;
};

export type FormSpec = {
  id: string;
  formId: string;
  edition: string;
  jurisdiction: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  fields: FormField[];
  evidenceRequirements: EvidenceRequirement[];
  fileSpecs: FileSpec[];
};

export type PacketItem = {
  docType: string;
  present: boolean;
  widthPx?: number;
  heightPx?: number;
  mimeType?: string;
  language?: string;
  translationPresent?: boolean;
};

export type Packet = {
  id: string;
  caseId: string;
  clientId: string;
  formSpecId: string;
  pinnedEdition: string;
  feePaidCents: number;
  items: PacketItem[];
};

const PHOTO_LIMITS = {
  mimeTypes: ["image/jpeg"],
  minWidthPx: 600,
  maxWidthPx: 1200,
  minHeightPx: 600,
  maxHeightPx: 1200,
  maxBytes: 2_400_000,
};

export const FORM_SPECS: FormSpec[] = [
  {
    id: "fs-i864-2024",
    formId: "I-864",
    edition: "2024-03",
    jurisdiction: "US-FED",
    effectiveFrom: "2024-04-01",
    effectiveTo: null,
    fields: [
      { key: "household_size", label: "Household size", required: true },
      { key: "sponsor_income", label: "Sponsor total income", required: true },
      { key: "assets", label: "Assets relied upon", required: false },
    ],
    evidenceRequirements: [
      { docType: "tax_return", label: "Most recent federal tax return", requiresTranslation: false },
      { docType: "employment_letter", label: "Employment verification letter", requiresTranslation: true },
      { docType: "birth_certificate", label: "Sponsor birth certificate", requiresTranslation: true },
    ],
    fileSpecs: [{ docType: "tax_return", mimeTypes: ["application/pdf"], minWidthPx: 0, maxWidthPx: 0, minHeightPx: 0, maxHeightPx: 0, maxBytes: 10_000_000 }],
  },
  {
    id: "fs-photo-ng-2021",
    formId: "NG-PASSPORT-PHOTO",
    edition: "2021-01",
    jurisdiction: "NG",
    effectiveFrom: "2021-01-01",
    effectiveTo: "2024-12-31",
    fields: [],
    evidenceRequirements: [{ docType: "passport_photo", label: "Passport photograph", requiresTranslation: false }],
    fileSpecs: [{ docType: "passport_photo", ...PHOTO_LIMITS, maxWidthPx: 900, maxHeightPx: 900 }],
  },
  {
    id: "fs-photo-ng-2025",
    formId: "NG-PASSPORT-PHOTO",
    edition: "2025-01",
    jurisdiction: "NG",
    effectiveFrom: "2025-01-01",
    effectiveTo: null,
    fields: [],
    evidenceRequirements: [{ docType: "passport_photo", label: "Passport photograph (white background)", requiresTranslation: false }],
    fileSpecs: [{ docType: "passport_photo", ...PHOTO_LIMITS }],
  },
  {
    id: "fs-medicaid-renewal-ca-2025",
    formId: "CA-MEDICAID-RENEWAL",
    edition: "2025-01",
    jurisdiction: "US-CA",
    effectiveFrom: "2025-01-01",
    effectiveTo: null,
    fields: [
      { key: "monthly_income", label: "Monthly household income", required: true },
      { key: "residency_address", label: "Residency address", required: true },
    ],
    evidenceRequirements: [
      { docType: "pay_stub", label: "Last three pay stubs", requiresTranslation: false },
      { docType: "residency_affidavit", label: "Landlord residency affidavit", requiresTranslation: false },
    ],
    fileSpecs: [],
  },
];

export const PACKETS: Packet[] = [
  {
    id: "pkt-1045-i864",
    caseId: "case-1045",
    clientId: "client-osei",
    formSpecId: "fs-i864-2024",
    pinnedEdition: "2024-03",
    feePaidCents: 0,
    items: [
      { docType: "tax_return", present: true, mimeType: "application/pdf" },
      { docType: "employment_letter", present: true, mimeType: "application/pdf", language: "en", translationPresent: false },
      { docType: "birth_certificate", present: false },
    ],
  },
  {
    id: "pkt-1042-medicaid",
    caseId: "case-1042",
    clientId: "client-johnson",
    formSpecId: "fs-medicaid-renewal-ca-2025",
    pinnedEdition: "2025-01",
    feePaidCents: 0,
    items: [
      { docType: "pay_stub", present: true, mimeType: "application/pdf" },
      { docType: "residency_affidavit", present: false },
    ],
  },
];

export function listFormSpecs(): FormSpec[] {
  return FORM_SPECS;
}

export function getFormSpec(id: string): FormSpec | undefined {
  return FORM_SPECS.find((s) => s.id === id);
}

export function listFormSpecsForForm(formId: string): FormSpec[] {
  return FORM_SPECS.filter((s) => s.formId === formId);
}

export function listPackets(clientId?: string): Packet[] {
  return clientId ? PACKETS.filter((p) => p.clientId === clientId) : PACKETS;
}

export function getPacket(id: string): Packet | undefined {
  return PACKETS.find((p) => p.id === id);
}

export function listPacketsForCase(caseId: string): Packet[] {
  return PACKETS.filter((p) => p.caseId === caseId);
}
