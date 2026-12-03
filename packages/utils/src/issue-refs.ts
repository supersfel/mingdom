/**
 * Issue links in a PR body. `Closes #N` (also close/fix/resolve forms) closes the issue on merge;
 * `Refs #N` only mentions it. Used by scripts/flow/ship.sh to check and tidy the board.
 */
export function issueRefs(body: string): { closes: number[]; refs: number[] } {
  const closes = numbers(body, /\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)/gi);
  const refs = numbers(body, /\bref(?:s|erences?)?\s+#(\d+)/gi).filter((n) => !closes.includes(n));
  return { closes, refs };
}

function numbers(text: string, pattern: RegExp): number[] {
  const out: number[] = [];
  for (const match of text.matchAll(pattern)) {
    const n = Number(match[1]);
    if (!out.includes(n)) out.push(n);
  }
  return out;
}
