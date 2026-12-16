import { CASES } from "@/lib/data";

export type ClaimType = "fact" | "inference" | "advocacy";
export type ReviewerStatus = "pending" | "confirmed" | "edited";

export type SourceSpan = {
  documentId: string;
  startChar: number;
  endChar: number;
};

export type StatementSegment = {
  id: string;
  text: string;
  claimType: ClaimType;
  sourceSpans: SourceSpan[];
  reviewerStatus: ReviewerStatus;
};

export type CaseRef = string | CaseLike;

export type CaseLike = {
  id: string;
  title: string;
  summary: string;
  applicant: string;
  checklist: { done: boolean }[];
};

type SegmentSource = {
  segments?: StatementSegment[];
};

type ReviewOverride = {
  status: ReviewerStatus;
  text?: string;
};

const reviewerOverrides = new Map<string, ReviewOverride>();

function resolveCase(ref: CaseRef): CaseLike | undefined {
  if (typeof ref === "string") {
    const found = CASES.find((c) => c.id === ref);
    return found as CaseLike | undefined;
  }
  return ref;
}

function applyOverrides(segment: StatementSegment): StatementSegment {
  const override = reviewerOverrides.get(segment.id);
  const base: StatementSegment = {
    ...segment,
    sourceSpans: [...segment.sourceSpans],
  };
  if (!override) {
    return base;
  }
  return {
    ...base,
    text: override.text ?? base.text,
    reviewerStatus: override.status,
  };
}

export function getSegments(ref: CaseRef): StatementSegment[] {
  const legalCase = resolveCase(ref);
  if (!legalCase) {
    return [];
  }
  const source = (legalCase as unknown as SegmentSource).segments ?? [];
  return source.map(applyOverrides);
}

export function applyReviewerStatus(
  id: string,
  status: ReviewerStatus,
  text?: string,
): void {
  const existing = reviewerOverrides.get(id);
  reviewerOverrides.set(id, {
    status,
    text: text ?? existing?.text,
  });
}
