import { parseAsks } from './asks.ts';
import type { Category, Issue, ProjectCard } from './types.ts';

const SUMMARY_MAX = 140;
const GOAL_HEADING = /^#{1,6}\s*목표\s*$/;

const AREA_NAMES: Record<string, { name: string; description: string }> = {
  'area:repo': { name: '레포·작업 방식', description: '개발 규칙, 스킬, 자동화, 공용 설정' },
  'area:trips': {
    name: '여행',
    description: '나고야·게로 여행 일정·후보·코스 (hq 프로젝트 탭 안)',
  },
  etc: { name: '기타', description: '아직 분류하지 않은 작업' },
};

/** Turns markdown into one plain line: links keep their text, code/emphasis/checkboxes go. */
function plain(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+(?:\[[ xX]\]\s+)?/gm, '')
    .replace(/^>\s?/gm, '')
    .replace(/[`*_~]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cap(text: string): string {
  const chars = [...text];
  return chars.length <= SUMMARY_MAX ? text : chars.slice(0, SUMMARY_MAX - 1).join('') + '…';
}

/** Issues where Claude keeps things only the user can do or decide (#325). */
export const ASK_LABEL = 'needs:user';
const ASK_MAX = 120;
const ASKS_SHOWN = 8;

/**
 * The "지금 해 주실 일" items of a needs:user issue (#448: "나중에" and done ones stay off the
 * home screen and the phone), as short plain lines.
 */
export function userAsks(body: string | undefined, labelNames: string[]): string[] {
  if (!body || !labelNames.includes(ASK_LABEL)) return [];
  return parseAsks(body)
    .now.slice(0, ASKS_SHOWN)
    .map(({ text: line }) => {
      const chars = [...plain(line)];
      return chars.length <= ASK_MAX ? chars.join('') : chars.slice(0, ASK_MAX - 1).join('') + '…';
    });
}

/** A short description for a card: the "## 목표" section, else the first paragraph. */
export function issueSummary(body: string | undefined): string {
  if (!body) return '';
  // Bodies can be long; only the start matters for a one-line summary.
  const lines = body.slice(0, 4000).split(/\r?\n/);
  const goal = lines.findIndex((line) => GOAL_HEADING.test(line.trim()));
  const picked: string[] = [];
  for (const line of goal >= 0 ? lines.slice(goal + 1) : lines) {
    if (/^#{1,6}\s/.test(line.trim())) {
      if (picked.length) break;
      continue;
    }
    if (!line.trim()) {
      if (picked.length) break;
      continue;
    }
    picked.push(line);
  }
  return cap(plain(picked.join('\n')));
}

/** The big bucket an issue belongs to: its app, else its area, else "etc". */
export function categoryOf(labelNames: string[]): string {
  // Trips are built inside hq but are their own project, so they win over app:hq.
  if (labelNames.includes('area:trips')) return 'area:trips';
  return (
    labelNames.find((name) => name.startsWith('app:')) ??
    labelNames.find((name) => name.startsWith('area:')) ??
    'etc'
  );
}

function describeCategory(key: string, projects: ProjectCard[]) {
  if (key.startsWith('app:')) {
    const slug = key.slice(4);
    const card = projects.find((project) => project.slug === slug);
    return { name: card?.name ?? slug, description: card?.summary ?? '' };
  }
  return AREA_NAMES[key] ?? { name: key.replace(/^area:/, ''), description: '' };
}

/** `closedByCategory`, when given, is the whole-repo done count per area (#642). */
export function groupCategories(
  issues: Issue[],
  projects: ProjectCard[],
  closedByCategory?: Record<string, number>,
): Category[] {
  const byKey = new Map<string, Category>();
  for (const issue of issues) {
    let cat = byKey.get(issue.category);
    if (!cat) {
      cat = {
        key: issue.category,
        ...describeCategory(issue.category, projects),
        counts: { todo: 0, inProgress: 0, done: 0 },
      };
      byKey.set(issue.category, cat);
    }
    if (issue.ongoing) continue;
    if (issue.status === 'todo') cat.counts.todo++;
    else if (issue.status === 'in_progress') cat.counts.inProgress++;
    else cat.counts.done++;
  }
  if (closedByCategory) {
    for (const cat of byKey.values()) {
      cat.counts.done = Math.max(cat.counts.done, closedByCategory[cat.key] ?? 0);
    }
  }
  const active = (c: Category) => c.counts.inProgress * 1000 + c.counts.todo;
  return [...byKey.values()].sort((a, b) => active(b) - active(a) || b.counts.done - a.counts.done);
}
