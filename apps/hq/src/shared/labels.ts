const KNOWN: Record<string, string | null> = {
  'type:feat': '기능',
  'type:fix': '버그',
  'type:refactor': '리팩터링',
  'type:perf': '성능',
  'type:chore': '설정',
  'type:docs': '문서',
  'priority:high': '중요',
  'priority:normal': null,
  'priority:low': null,
  'area:repo': '레포',
  'area:trips': '여행',
  blocked: null, // rendered as a dedicated badge
  ongoing: '늘 열림', // logs and ask lists, not counted as work (#654)
};

/** Maps GitHub label names to short, human-friendly tags (null = hidden). */
export function displayLabels(names: string[], max = 3): string[] {
  const out: string[] = [];
  for (const name of names) {
    const shown = name in KNOWN ? KNOWN[name] : name.startsWith('app:') ? name.slice(4) : name;
    if (shown) out.push(shown);
    if (out.length === max) break;
  }
  return out;
}
