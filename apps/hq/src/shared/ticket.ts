/** How a ticket (issue) is shown in the task list: a short title, an icon and a soft tint. */

const PREFIX = /^([^:：]{1,10})[:：]\s*(.+)$/;

/** "붕어빵: 게임 시작 광고" → "게임 시작 광고": the icon already says which app it belongs to. */
export function ticketTitle(title: string): string {
  const conventional = CONVENTIONAL.exec(title.trim());
  if (conventional && PR_KIND[conventional[1]!.toLowerCase()]) return conventional[3]!.trim();
  const match = PREFIX.exec(title.trim());
  return match?.[2]?.trim() || title;
}

const PR_KIND: Record<string, string> = {
  feat: '기능',
  fix: '수정',
  refactor: '정리',
  perf: '성능',
  chore: '정리',
  docs: '문서',
  test: '테스트',
  style: '정리',
  ci: '자동화',
};
const CONVENTIONAL = /^(\w+)(?:\(([^)]{1,20})\))?!?:\s*(.+)$/;

/** Commit scopes (folder names) in short Korean: "bungeoppang" read as jargon and got cut to "bung…" (#698). */
const PR_SCOPE: Record<string, string> = {
  hq: '대시보드',
  reels: '릴스',
  trips: '여행',
  bungeoppang: '붕어빵',
  repo: '레포',
  utils: '공용',
  'ui-check': '화면 검사',
};

/** "feat(hq): 릴스 ✓ 표시 (#338)" → { title: "릴스 ✓ 표시", tag: "기능 · 대시보드" }: the PR tab in plain words. */
export function prTitle(raw: string): { title: string; tag: string | null } {
  const m = CONVENTIONAL.exec(raw.trim());
  const kind = m && PR_KIND[m[1]!.toLowerCase()];
  if (!m || !kind) return { title: raw, tag: null };
  const title = m[3]!.replace(/\s*\(#\d+\)\s*$/, '').trim() || raw;
  const scope = m[2] && (PR_SCOPE[m[2].toLowerCase()] ?? m[2]);
  return { title, tag: scope ? `${kind} · ${scope}` : kind };
}

export function ticketIcon(
  category: string,
  projects: readonly { slug: string; icon: string }[],
): string {
  if (category.startsWith('app:')) {
    const slug = category.slice('app:'.length);
    const icon = projects.find((p) => p.slug === slug)?.icon;
    if (icon) return icon;
  }
  if (category === 'area:repo') return '🛠️';
  if (category === 'area:trips') return '✈️';
  return '📌';
}

export type TicketTone = 'blue' | 'purple' | 'green';
const TONES: readonly TicketTone[] = ['blue', 'purple', 'green'];

/** A stable soft background per category, so the same app always looks the same. */
export function ticketTone(category: string): TicketTone {
  let hash = 0;
  for (const ch of category) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length] ?? 'blue';
}

/** Work finished in the last `hours`, newest first: so home shows what was just done. */
export function doneRecently<T extends { status: string; closedAt: string | null }>(
  issues: readonly T[],
  now: Date,
  hours = 24,
  limit = 5,
): T[] {
  const since = now.getTime() - hours * 60 * 60 * 1000;
  return issues
    .filter((i) => i.status === 'done' && i.closedAt !== null && Date.parse(i.closedAt) >= since)
    .sort((a, b) => Date.parse(b.closedAt ?? '') - Date.parse(a.closedAt ?? ''))
    .slice(0, limit);
}

type ActivityOf<I, P> =
  { kind: 'issue'; at: string; item: I } | { kind: 'pr'; at: string; item: P };

/**
 * The latest moves, one line per piece of work (#726): a PR folds into the issue it closes, and
 * always-open logs and issues the page already lists (`shown`) are left out.
 */
export function recentActivity<
  I extends { number: number; updatedAt: string; ongoing?: true; prs?: number[] },
  P extends { number: number; updatedAt: string },
>(
  issues: readonly I[],
  pullRequests: readonly P[],
  shown: ReadonlySet<number> = new Set(),
  limit = 5,
): ActivityOf<I, P>[] {
  const prMoved = new Map(pullRequests.map((pr) => [pr.number, pr.updatedAt]));
  const folded = new Set(issues.flatMap((issue) => issue.prs ?? []));
  const lines: ActivityOf<I, P>[] = [];
  for (const item of issues) {
    if (item.ongoing || shown.has(item.number)) continue;
    const moves = [item.updatedAt, ...(item.prs ?? []).map((n) => prMoved.get(n) ?? '')];
    lines.push({ kind: 'issue', at: moves.sort().at(-1)!, item });
  }
  for (const item of pullRequests) {
    if (!folded.has(item.number)) lines.push({ kind: 'pr', at: item.updatedAt, item });
  }
  return lines.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, limit);
}

/** What "Claude에게 물어보기" copies: "#58 게임 시작 광고 " — ready to paste and type a question after. */
export function askText(issue: { number: number; title: string }): string {
  return `#${issue.number} ${ticketTitle(issue.title)} `;
}
