/**
 * Minimal LCS diff utilities — written in-house because the project forbids
 * new npm dependencies (ARCHITECTURE.md invariant #4).
 *
 * Register Guard uses this to measure how much a worker rewrote a model draft:
 * `editDistance` is the number persisted on each DraftRevision row, which turns
 * the revision table into a measurable eval set of expert edits.
 */

export type DiffOp = {
  type: "equal" | "insert" | "delete";
  text: string;
};

export type DiffSummary = {
  inserted: number;
  deleted: number;
  unchanged: number;
};

/** Above this token count the O(n*m) table is skipped in favour of a coarse diff. */
const MAX_TOKENS = 600;

const WORD_PATTERN = /[a-z0-9']+/g;

export function splitLines(text: string): string[] {
  return text.replace(/\r\n/g, "\n").split("\n");
}

/** Lowercased word tokens; punctuation and whitespace are ignored for scoring. */
export function splitWords(text: string): string[] {
  return text.toLowerCase().match(WORD_PATTERN) ?? [];
}

function lcsTable(a: string[], b: string[]): number[][] {
  const table: number[][] = [];
  for (let i = 0; i <= a.length; i += 1) {
    table.push(new Array<number>(b.length + 1).fill(0));
  }
  for (let i = a.length - 1; i >= 0; i -= 1) {
    const row = table[i];
    const nextRow = table[i + 1];
    for (let j = b.length - 1; j >= 0; j -= 1) {
      row[j] =
        a[i] === b[j] ? nextRow[j + 1] + 1 : Math.max(nextRow[j], row[j + 1]);
    }
  }
  return table;
}

/** Length of the longest common subsequence between two token streams. */
export function lcsLength(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0;
  if (a.length > MAX_TOKENS || b.length > MAX_TOKENS) {
    // Coarse fallback: positional matches only, keeps the UI responsive on huge drafts.
    let matches = 0;
    const limit = Math.min(a.length, b.length);
    for (let i = 0; i < limit; i += 1) {
      if (a[i] === b[i]) matches += 1;
    }
    return matches;
  }
  return lcsTable(a, b)[0][0];
}

function coarseOps(a: string[], b: string[]): DiffOp[] {
  if (a.join(" ") === b.join(" ")) return [{ type: "equal", text: a.join(" ") }];
  return [
    { type: "delete", text: a.join(" ") },
    { type: "insert", text: b.join(" ") },
  ];
}

/** Token-level diff presented as merged contiguous runs. */
export function diffTokens(a: string[], b: string[]): DiffOp[] {
  if (a.length === 0 && b.length === 0) return [];
  if (a.length > MAX_TOKENS || b.length > MAX_TOKENS) return coarseOps(a, b);

  const table = lcsTable(a, b);
  const ops: DiffOp[] = [];
  const push = (type: DiffOp["type"], text: string): void => {
    const last = ops[ops.length - 1];
    if (last && last.type === type) {
      last.text = `${last.text} ${text}`;
      return;
    }
    ops.push({ type, text });
  };

  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push("equal", a[i]);
      i += 1;
      j += 1;
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      push("delete", a[i]);
      i += 1;
    } else {
      push("insert", b[j]);
      j += 1;
    }
  }
  while (i < a.length) {
    push("delete", a[i]);
    i += 1;
  }
  while (j < b.length) {
    push("insert", b[j]);
    j += 1;
  }
  return ops;
}

/** Line-level diff, used to render "what the model wrote" vs "what the expert signed". */
export function diffLines(previous: string, next: string): DiffOp[] {
  return diffTokens(splitLines(previous), splitLines(next));
}

/** Word-level diff for inline highlighting of AI tells the worker edited away. */
export function diffWords(previous: string, next: string): DiffOp[] {
  return diffTokens(splitWords(previous), splitWords(next));
}

/** Word-level edit distance stored on DraftRevision.editDistance (schema: int). */
export function editDistance(previous: string, next: string): number {
  const a = splitWords(previous);
  const b = splitWords(next);
  return a.length + b.length - 2 * lcsLength(a, b);
}

/** Edit distance normalised by the edited length, for a 0–1 "rewrite share" badge. */
export function editShare(previous: string, next: string): number {
  const words = splitWords(next).length;
  if (words === 0) return editDistance(previous, next) > 0 ? 1 : 0;
  return Math.min(1, editDistance(previous, next) / words);
}

export function summarizeDiff(ops: DiffOp[]): DiffSummary {
  const summary: DiffSummary = { inserted: 0, deleted: 0, unchanged: 0 };
  for (const op of ops) {
    const count = op.text.trim().length === 0 ? 0 : op.text.trim().split(/\s+/).length;
    if (op.type === "insert") summary.inserted += count;
    else if (op.type === "delete") summary.deleted += count;
    else summary.unchanged += count;
  }
  return summary;
}
