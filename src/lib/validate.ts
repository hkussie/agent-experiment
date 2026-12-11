/**
 * Deterministic packet linter.
 *
 * Pure function, no I/O: takes a pinned packet and the form spec edition it was
 * assembled against and returns one result per rule. Statuses are only "pass" or
 * "fail" — there is no "warn", because anything short of a hard failure must not
 * block filing. Nothing here mutates the packet or auto-submits anything.
 */

import type { FormSpec, Packet, PacketItem } from "@/lib/formspecs";

export type CheckStatus = "pass" | "fail";

export type CheckResult = {
  ruleId: string;
  status: CheckStatus;
  detail: string;
};

function itemFor(packet: Packet, docType: string): PacketItem | undefined {
  return packet.items.find((item) => item.docType === docType);
}

export function validatePacket(packet: Packet, spec: FormSpec): CheckResult[] {
  const results: CheckResult[] = [];

  for (const requirement of spec.evidenceRequirements) {
    const item = itemFor(packet, requirement.docType);
    const ruleId = `evidence:${requirement.docType}`;

    if (!item || !item.present) {
      results.push({
        ruleId,
        status: "fail",
        detail: `Missing required evidence: ${requirement.label}.`,
      });
      continue;
    }

    results.push({
      ruleId,
      status: "pass",
      detail: `${requirement.label} present${item.mimeType ? ` (${item.mimeType})` : ""}.`,
    });

    if (requirement.requiresTranslation) {
      const translationRuleId = `translation:${requirement.docType}`;
      if (item.translationPresent) {
        results.push({
          ruleId: translationRuleId,
          status: "pass",
          detail: `Certified translation attached for ${requirement.label}.`,
        });
      } else {
        results.push({
          ruleId: translationRuleId,
          status: "fail",
          detail: `Certified translation missing for ${requirement.label}.`,
        });
      }
    }
  }

  for (const fileSpec of spec.fileSpecs) {
    const item = itemFor(packet, fileSpec.docType);
    if (!item || !item.present) continue;

    const ruleId = `file:${fileSpec.docType}`;
    const problems: string[] = [];

    if (
      item.mimeType !== undefined &&
      fileSpec.mimeTypes.length > 0 &&
      !fileSpec.mimeTypes.includes(item.mimeType)
    ) {
      problems.push(`type ${item.mimeType} not allowed (${fileSpec.mimeTypes.join(", ")})`);
    }

    const boundedWidth = fileSpec.minWidthPx > 0 && fileSpec.maxWidthPx > 0;
    if (boundedWidth && item.widthPx !== undefined) {
      if (item.widthPx < fileSpec.minWidthPx || item.widthPx > fileSpec.maxWidthPx) {
        problems.push(
          `width ${item.widthPx}px outside ${fileSpec.minWidthPx}–${fileSpec.maxWidthPx}px`,
        );
      }
    }

    const boundedHeight = fileSpec.minHeightPx > 0 && fileSpec.maxHeightPx > 0;
    if (boundedHeight && item.heightPx !== undefined) {
      if (item.heightPx < fileSpec.minHeightPx || item.heightPx > fileSpec.maxHeightPx) {
        problems.push(
          `height ${item.heightPx}px outside ${fileSpec.minHeightPx}–${fileSpec.maxHeightPx}px`,
        );
      }
    }

    if (problems.length > 0) {
      results.push({
        ruleId,
        status: "fail",
        detail: `${fileSpec.docType} violates file spec: ${problems.join("; ")}.`,
      });
    } else {
      results.push({
        ruleId,
        status: "pass",
        detail: `${fileSpec.docType} conforms to its file spec.`,
      });
    }
  }

  return results;
}
