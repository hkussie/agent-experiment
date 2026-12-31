import Link from "next/link";
import { notFound } from "next/navigation";
import CopilotPanel from "@/components/CopilotPanel";
import RulePackDiffPanel, {
  type RulePackClauseView,
  type RulePackDiffView,
} from "@/components/RulePackDiffPanel";
import { CASES } from "@/lib/data";
import {
  DEFAULT_RULE_PACK_ID,
  RULE_PACKS,
  RULE_PACK_DIFF_ENABLED,
  getCaseRulePackId,
  getClauses,
  getRulePack,
  type RuleClause,
} from "@/lib/rule-packs";
import { CASE_STATUS_LABELS } from "@/lib/types";

export function generateStaticParams() {
  return CASES.map((c) => ({ id: c.id }));
}

type CaseDetailProps = {
  params: Promise<{ id: string }>;
};

function clauseConditionKey(condition: RuleClause["condition"]): string {
  return [
    condition.procedureFamily,
    condition.modifierAllowed ? "allowed" : "blocked",
    condition.maxUnits,
    condition.note,
  ].join("|");
}

function toClauseView(clause: RuleClause): RulePackClauseView {
  return {
    id: clause.id,
    code: clause.code,
    condition: clause.condition.note,
    citationUrl: clause.citationUrl,
  };
}

function buildRulePackDiffProps(caseId: string): {
  pinnedVersionLabel: string;
  pinnedEffectiveAt: string;
  diffs: RulePackDiffView[];
} {
  const pinnedPackId = getCaseRulePackId(caseId);
  const pinnedPack = getRulePack(pinnedPackId) ?? getRulePack(DEFAULT_RULE_PACK_ID);
  if (!pinnedPack) {
    return { pinnedVersionLabel: "unknown", pinnedEffectiveAt: "unknown", diffs: [] };
  }

  const beforeClauses = getClauses(pinnedPack.id);
  const beforeByCode = new Map(beforeClauses.map((clause) => [clause.code, clause]));

  const diffs = RULE_PACKS.filter((pack) => pack.id !== pinnedPack.id)
    .filter((pack) => pack.effectiveAt > pinnedPack.effectiveAt)
    .filter((pack) => pinnedPack.id === DEFAULT_RULE_PACK_ID || pack.payer === pinnedPack.payer)
    .sort((a, b) => b.effectiveAt.localeCompare(a.effectiveAt))
    .map((pack) => {
      const afterClauses = getClauses(pack.id);
      const afterByCode = new Map(afterClauses.map((clause) => [clause.code, clause]));
      const added: RulePackClauseView[] = [];
      const removed: RulePackClauseView[] = [];
      const retained: RulePackClauseView[] = [];

      for (const clause of afterClauses) {
        const before = beforeByCode.get(clause.code);
        if (!before) {
          added.push(toClauseView(clause));
        } else if (clauseConditionKey(before.condition) === clauseConditionKey(clause.condition)) {
          retained.push(toClauseView(clause));
        }
      }

      for (const clause of beforeClauses) {
        if (!afterByCode.has(clause.code)) removed.push(toClauseView(clause));
      }

      return {
        packId: pack.id,
        payer: pack.payer,
        versionLabel: pack.versionLabel,
        effectiveAt: pack.effectiveAt,
        added,
        removed,
        retained,
      };
    });

  return {
    pinnedVersionLabel: pinnedPack.versionLabel,
    pinnedEffectiveAt: pinnedPack.effectiveAt,
    diffs,
  };
}

export default async function CaseDetailPage({ params }: CaseDetailProps) {
  const { id } = await params;
  const caseItem = CASES.find((c) => c.id === id);
  if (!caseItem) notFound();

  const outstanding = caseItem.checklist.filter((item) => !item.done).length;
  const rulePackDiffProps = buildRulePackDiffProps(caseItem.id);

  return (
    <main data-testid="case-detail" className="mx-auto max-w-4xl px-6 py-10">
      <Link
        href="/cases"
        data-testid="back-to-cases"
        className="text-sm text-slate-500 transition-colors hover:text-slate-900"
      >
        ← All cases
      </Link>

      <header className="mt-4">
        <h1 data-testid="case-title" className="text-2xl font-semibold text-slate-900">
          {caseItem.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {caseItem.applicant} · {caseItem.category.replace(/_/g, " ")} · opened{" "}
          {caseItem.createdAt}
        </p>
        <span
          data-testid="case-status"
          className="mt-3 inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
        >
          {CASE_STATUS_LABELS[caseItem.status]}
        </span>
      </header>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Summary</h2>
        <p data-testid="case-summary" className="mt-2 text-sm leading-relaxed text-slate-700">
          {caseItem.summary}
        </p>
      </section>

      <section
        data-testid="case-checklist"
        className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Checklist
          </h2>
          <span data-testid="case-outstanding-count" className="text-xs text-slate-500">
            {outstanding} outstanding
          </span>
        </div>
        <ul className="mt-3 space-y-2">
          {caseItem.checklist.map((item, index) => (
            <li
              key={item.label}
              data-testid={`checklist-item-${index}`}
              className="flex items-center gap-3 text-sm"
            >
              <span aria-hidden className={item.done ? "text-emerald-600" : "text-slate-400"}>
                {item.done ? "✓" : "○"}
              </span>
              <span className={item.done ? "text-slate-400 line-through" : "text-slate-800"}>
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {RULE_PACK_DIFF_ENABLED && <RulePackDiffPanel {...rulePackDiffProps} />}

      <CopilotPanel caseId={caseItem.id} />
    </main>
  );
}
