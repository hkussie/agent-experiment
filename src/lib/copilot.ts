import type { Case, Template } from "./types";

export type DraftResult = {
  headline: string;
  body: string;
  confidence: "draft" | "review_recommended";
  generatedAt: string;
};

const CONFIDENCE_BY_CATEGORY: Record<Case["category"], DraftResult["confidence"]> = {
  benefits: "draft",
  insurance: "review_recommended",
  medical_billing: "draft",
  immigration: "review_recommended",
};

export function fillTemplate(template: Template, c: Case): string {
  const missing = c.checklist.filter((i) => !i.done);
  return template.body
    .replace("{{applicant}}", c.applicant)
    .replace("{{title}}", c.title)
    .replace("{{denial}}", missing[0]?.label ?? "prior denial on record")
    .replace(
      "{{evidence}}",
      c.checklist.filter((i) => i.done).map((i) => `- ${i.label}: provided`).join("\n") ||
        "- pending document collection",
    )
    .replace(
      "{{outcome}}",
      missing.length === 0
        ? "approval for continued benefits"
        : `conditional review pending ${missing.length} outstanding item(s)`,
    );
}

export async function generateDraft(c: Case, templates: Template[]): Promise<DraftResult> {
  const template = templates.find((t) => t.category === c.category) ?? templates[0];
  const body = fillTemplate(template, c);
  await new Promise((r) => setTimeout(r, 400));
  return {
    headline: `${template.name} — draft`,
    body: body,
    confidence: CONFIDENCE_BY_CATEGORY[c.category],
    generatedAt: new Date().toISOString(),
  };
}
