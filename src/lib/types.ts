export type CaseStatus = "intake" | "gathering_docs" | "in_review" | "determination_sent" | "closed";

export type Case = {
  id: string;
  title: string;
  applicant: string;
  category: "benefits" | "insurance" | "medical_billing" | "immigration";
  status: CaseStatus;
  createdAt: string;
  summary: string;
  checklist: { label: string; done: boolean }[];
};

export type Template = {
  id: string;
  name: string;
  category: Case["category"];
  description: string;
  body: string;
};

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  intake: "Intake",
  gathering_docs: "Gathering Docs",
  in_review: "In Review",
  determination_sent: "Determination Sent",
  closed: "Closed",
};
