import { describe, expect, it } from 'vitest';
import { categoryOf, groupCategories, issueSummary, userAsks } from './work.ts';
import { toIssue } from './issues.ts';
import type { Issue, ProjectCard, RawIssue } from './types.ts';

const rawIssue = (overrides: Partial<RawIssue> = {}): RawIssue => ({
  number: 1,
  title: 'T',
  url: 'https://github.com/o/r/issues/1',
  state: 'OPEN',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  closedAt: null,
  labels: { nodes: [] },
  closedByPullRequestsReferences: { nodes: [] },
  ...overrides,
});

const board = (name: string): NonNullable<RawIssue['projectItems']> => ({
  nodes: [{ fieldValueByName: { name } }],
});

describe('status from the project board', () => {
  it('uses the board Status when the issue is on the board', () => {
    expect(toIssue(rawIssue({ projectItems: board('In Progress') })).status).toBe('in_progress');
    expect(toIssue(rawIssue({ projectItems: board('Todo') })).status).toBe('todo');
    expect(toIssue(rawIssue({ projectItems: board('Done') })).status).toBe('done');
  });

  it('treats a closed issue as done whatever the board says', () => {
    const issue = toIssue(rawIssue({ state: 'CLOSED', projectItems: board('In Progress') }));
    expect(issue.status).toBe('done');
  });

  it('falls back to linked PRs when the board has no status', () => {
    const issue = toIssue(
      rawIssue({
        projectItems: { nodes: [{ fieldValueByName: null }] },
        closedByPullRequestsReferences: { nodes: [{ state: 'OPEN' }] },
      }),
    );
    expect(issue.status).toBe('in_progress');
  });

  it('adds a summary and category to each issue', () => {
    const issue = toIssue(
      rawIssue({
        body: '## 목표\n\n폰에서 보는 대시보드\n\n## 완료 기준\n- [ ] x',
        labels: { nodes: [{ name: 'app:hq', color: 'fff' }] },
      }),
    );
    expect(issue.summary).toBe('폰에서 보는 대시보드');
    expect(issue.category).toBe('app:hq');
  });
});

describe('issueSummary', () => {
  it('takes the text under the 목표 heading', () => {
    expect(issueSummary('## 목표\n대시보드를 **예쁘게** 만든다.\n둘째 줄\n\n## 메모\n무시')).toBe(
      '대시보드를 예쁘게 만든다. 둘째 줄',
    );
  });

  it('falls back to the first paragraph', () => {
    expect(issueSummary('첫 문단이에요.\n\n두 번째')).toBe('첫 문단이에요.');
  });

  it('strips links, code and checkboxes', () => {
    expect(issueSummary('- [ ] [문서](https://x.y) 보고 `pnpm check` 통과')).toBe(
      '문서 보고 pnpm check 통과',
    );
  });

  it('caps long text', () => {
    const out = issueSummary('가'.repeat(500));
    expect([...out].length).toBeLessThanOrEqual(140);
    expect(out.endsWith('…')).toBe(true);
  });

  it('returns an empty string for an empty body', () => {
    expect(issueSummary('')).toBe('');
    expect(issueSummary(undefined)).toBe('');
  });
});

describe('categoryOf', () => {
  it('prefers app labels, then area labels', () => {
    expect(categoryOf(['type:feat', 'app:hq'])).toBe('app:hq');
    expect(categoryOf(['area:repo'])).toBe('area:repo');
    expect(categoryOf(['type:fix'])).toBe('etc');
  });
});

const issue = (overrides: Partial<Issue>): Issue => ({
  number: 1,
  title: 'T',
  url: 'u',
  status: 'todo',
  blocked: false,
  labels: [],
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  closedAt: null,
  summary: '',
  category: 'etc',
  ...overrides,
});

describe('groupCategories', () => {
  const projects: ProjectCard[] = [
    {
      slug: 'hq',
      name: '관리 대시보드',
      status: '운영',
      url: null,
      icon: '관',
      summary: '폰에서 보는 현황판',
    },
  ];

  it('counts work per category and names it from the project card', () => {
    const cats = groupCategories(
      [
        issue({ number: 1, category: 'app:hq', status: 'in_progress' }),
        issue({ number: 2, category: 'app:hq', status: 'todo' }),
        issue({ number: 3, category: 'app:hq', status: 'done' }),
        issue({ number: 4, category: 'area:repo', status: 'done' }),
      ],
      projects,
    );
    expect(cats[0]).toEqual({
      key: 'app:hq',
      name: '관리 대시보드',
      description: '폰에서 보는 현황판',
      counts: { todo: 1, inProgress: 1, done: 1 },
    });
    expect(cats[1]).toMatchObject({ key: 'area:repo', name: '레포·작업 방식' });
  });

  it('does not count always-open logs as work (#654)', () => {
    const cats = groupCategories(
      [
        issue({ category: 'area:repo', status: 'todo', ongoing: true }),
        issue({ category: 'area:repo', status: 'todo' }),
      ],
      [],
    );
    expect(cats[0]?.counts).toEqual({ todo: 1, inProgress: 0, done: 0 });
  });

  it('orders categories by active work first', () => {
    const cats = groupCategories(
      [
        issue({ category: 'area:repo', status: 'done' }),
        issue({ category: 'app:web', status: 'in_progress' }),
      ],
      [],
    );
    expect(cats.map((c) => c.key)).toEqual(['app:web', 'area:repo']);
    expect(cats[0]?.name).toBe('web');
  });
});

describe('userAsks (#325: questions Claude keeps for the user)', () => {
  const body = `## 목표
물어볼 것

## 지금 쌓인 질문·부탁
- [ ] 예약 작업 \`reels-auto\` 권한 모드 변경
- [x] 이미 한 일
- [ ] 유튜브 계정 만들기 (#321)
`;
  it('lists the unchecked items of an issue marked needs:user', () => {
    expect(userAsks(body, ['needs:user'])).toEqual([
      '예약 작업 reels-auto 권한 모드 변경',
      '유튜브 계정 만들기 (#321)',
    ]);
  });
  it('ignores issues without the label, and keeps the list short', () => {
    expect(userAsks(body, ['type:chore'])).toEqual([]);
    const many = Array.from({ length: 20 }, (_, i) => `- [ ] 일 ${i}`).join('\n');
    expect(userAsks(many, ['needs:user'])).toHaveLength(8);
    expect(userAsks(`- [ ] ${'가'.repeat(300)}`, ['needs:user'])[0]!.length).toBeLessThanOrEqual(
      120,
    );
  });
});

describe('여행 as its own bucket (trips live inside hq but are their own project)', () => {
  it('files a trip issue under 여행 even when it also says app:hq', () => {
    expect(categoryOf(['app:hq', 'area:trips', 'type:feat'])).toBe('area:trips');
  });
  it('names the bucket 여행', () => {
    const cats = groupCategories([issue({ category: 'area:trips', status: 'todo' })], []);
    expect(cats[0]).toMatchObject({ key: 'area:trips', name: '여행' });
  });
});
