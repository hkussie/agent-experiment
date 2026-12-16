export type SpecDocType =
  | "form-edition"
  | "fee-schedule"
  | "photo-spec"
  | "filing-address"
  | "instruction";

export type SpecDocument = {
  id: string;
  authority: string;
  docType: SpecDocType;
  url: string;
  firstSeenAt: string;
};

export type SpecAssertion = {
  id: string;
  formId: string;
  field: string;
  authority: string;
  value: string;
  sourceQuote: string;
  effectiveFrom: string;
  effectiveTo?: string;
};

export type SpecChange = {
  id: string;
  assertionId: string;
  formId: string;
  field: string;
  oldValue: string;
  newValue: string;
  detectedAt: string;
  severity: "low" | "medium" | "high";
};

export type CaseFieldValue = {
  formId: string;
  field: string;
  value: string;
};

export type CaseRecord = {
  id: string;
  title?: string;
  values: CaseFieldValue[];
};

export type CaseComplianceCheck = {
  assertionId: string;
  formId: string;
  field: string;
  authority: string;
  specValue: string;
  caseValue: string;
  status: "ok" | "drift" | "unknown";
  sourceQuote?: string;
};

export const SPEC_DOCUMENTS: SpecDocument[] = [
  {
    id: "doc-i90-edition",
    authority: "USCIS",
    docType: "form-edition",
    url: "https://www.uscis.gov/i-90",
    firstSeenAt: "2024-08-30",
  },
  {
    id: "doc-n400-edition",
    authority: "USCIS",
    docType: "form-edition",
    url: "https://www.uscis.gov/n-400",
    firstSeenAt: "2024-08-30",
  },
  {
    id: "doc-i765-edition",
    authority: "USCIS",
    docType: "form-edition",
    url: "https://www.uscis.gov/i-765",
    firstSeenAt: "2024-08-30",
  },
  {
    id: "doc-fee-schedule",
    authority: "USCIS",
    docType: "fee-schedule",
    url: "https://www.uscis.gov/forms/filing-fees",
    firstSeenAt: "2024-04-01",
  },
  {
    id: "doc-photo-specs",
    authority: "U.S. Department of State",
    docType: "photo-spec",
    url: "https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/photos.html",
    firstSeenAt: "2024-06-01",
  },
  {
    id: "doc-i130-address",
    authority: "USCIS",
    docType: "filing-address",
    url: "https://www.uscis.gov/i-130",
    firstSeenAt: "2025-01-15",
  },
];

export const SPEC_ASSERTIONS: SpecAssertion[] = [
  {
    id: "assert-i90-edition",
    formId: "I-90",
    field: "Edition date",
    authority: "USCIS",
    value: "08/30/2024",
    sourceQuote: "Use the 08/30/24 edition of Form I-90. Older editions are not accepted.",
    effectiveFrom: "2024-08-30",
  },
  {
    id: "assert-n400-edition",
    formId: "N-400",
    field: "Edition date",
    authority: "USCIS",
    value: "08/30/2024",
    sourceQuote: "The current edition date for Form N-400 is 08/30/2024.",
    effectiveFrom: "2024-08-30",
  },
  {
    id: "assert-i765-edition",
    formId: "I-765",
    field: "Edition date",
    authority: "USCIS",
    value: "08/30/2024",
    sourceQuote: "The current edition date for Form I-765 is 08/30/2024.",
    effectiveFrom: "2024-08-30",
  },
  {
    id: "assert-i130-fee",
    formId: "I-130",
    field: "Filing fee",
    authority: "USCIS",
    value: "$675",
    sourceQuote: "The filing fee for a paper Form I-130 is $675.",
    effectiveFrom: "2024-04-01",
  },
  {
    id: "assert-i90-fee",
    formId: "I-90",
    field: "Filing fee",
    authority: "USCIS",
    value: "$455",
    sourceQuote: "The filing fee for a paper Form I-90 is $455.",
    effectiveFrom: "2024-04-01",
  },
  {
    id: "assert-n400-photo",
    formId: "N-400",
    field: "Photo size",
    authority: "U.S. Department of State",
    value: "2 x 2 inches, white background",
    sourceQuote:
      "Provide two identical color photographs, 2 x 2 inches, taken against a plain white background.",
    effectiveFrom: "2024-06-01",
  },
  {
    id: "assert-i130-address",
    formId: "I-130",
    field: "Filing address",
    authority: "USCIS",
    value: "USCIS Dallas Lockbox",
    sourceQuote: "File a standalone Form I-130 at the USCIS Dallas Lockbox.",
    effectiveFrom: "2025-01-15",
  },
  {
    id: "assert-i864-edition-retired",
    formId: "I-864",
    field: "Edition date",
    authority: "USCIS",
    value: "03/01/2021",
    sourceQuote: "Superseded edition retained for historical audit context.",
    effectiveFrom: "2021-03-01",
    effectiveTo: "2024-10-31",
  },
];

export const SPEC_CHANGES: SpecChange[] = [
  {
    id: "change-i90-edition",
    assertionId: "assert-i90-edition",
    formId: "I-90",
    field: "Edition date",
    oldValue: "01/01/2023",
    newValue: "08/30/2024",
    detectedAt: "2025-02-03T09:15:00Z",
    severity: "high",
  },
  {
    id: "change-i130-fee",
    assertionId: "assert-i130-fee",
    formId: "I-130",
    field: "Filing fee",
    oldValue: "$535",
    newValue: "$675",
    detectedAt: "2025-02-03T09:15:00Z",
    severity: "medium",
  },
  {
    id: "change-n400-photo",
    assertionId: "assert-n400-photo",
    formId: "N-400",
    field: "Photo size",
    oldValue: "2 x 2 inches, off-white background",
    newValue: "2 x 2 inches, white background",
    detectedAt: "2025-02-01T14:00:00Z",
    severity: "low",
  },
  {
    id: "change-i130-address",
    assertionId: "assert-i130-address",
    formId: "I-130",
    field: "Filing address",
    oldValue: "USCIS Phoenix Lockbox",
    newValue: "USCIS Dallas Lockbox",
    detectedAt: "2025-01-15T11:30:00Z",
    severity: "high",
  },
];

function normalize(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

/**
 * Compare a case's captured field values against the currently effective spec
 * assertions. Pure and read-only: returns a proposal set for a human reviewer
 * and never files or submits anything.
 */
export function runCaseRecheck(
  caseOrId: string | CaseRecord,
  maybeValues: CaseFieldValue[] = [],
): CaseComplianceCheck[] {
  const values = typeof caseOrId === "string" ? maybeValues : caseOrId.values;
  const byKey = new Map<string, string>();

  for (const entry of values) {
    byKey.set(`${entry.formId}::${normalize(entry.field)}`, entry.value);
  }

  return SPEC_ASSERTIONS.filter((assertion) => !assertion.effectiveTo).map((assertion) => {
    const caseValue = byKey.get(`${assertion.formId}::${normalize(assertion.field)}`);
    let status: CaseComplianceCheck["status"] = "unknown";

    if (caseValue !== undefined) {
      status = normalize(caseValue) === normalize(assertion.value) ? "ok" : "drift";
    }

    return {
      assertionId: assertion.id,
      formId: assertion.formId,
      field: assertion.field,
      authority: assertion.authority,
      specValue: assertion.value,
      caseValue: caseValue ?? "Not provided",
      status,
      sourceQuote: assertion.sourceQuote,
    };
  });
}
