import { describe, expect, it } from 'vitest';
import {
  doneRecently,
  prTitle,
  recentActivity,
  ticketIcon,
  ticketTitle,
  ticketTone,
} from './ticket.ts';

describe('ticketTitle', () => {
  it('drops a short "area:" prefix, since the icon already says where it belongs', () => {
    expect(ticketTitle('붕어빵: 게임 시작 광고 (하루 한 번)')).toBe('게임 시작 광고 (하루 한 번)');
    expect(ticketTitle('대시보드：화면 테마 고르기')).toBe('화면 테마 고르기');
  });

  it('keeps titles without a prefix, long prefixes, and a colon with nothing after it', () => {
    expect(ticketTitle('카카오 알림')).toBe('카카오 알림');
    expect(ticketTitle('이건 아주 길고 긴 문장인데 중간에: 콜론')).toBe(
      '이건 아주 길고 긴 문장인데 중간에: 콜론',
    );
    expect(ticketTitle('메모:')).toBe('메모:');
  });

  it('drops a Conventional Commits prefix of any length (#572)', () => {
    expect(ticketTitle('feat(trips): 후보 장소 설명 보강')).toBe('후보 장소 설명 보강');
    expect(ticketTitle('chore(bungeoppang): 상점 정리')).toBe('상점 정리');
    expect(ticketTitle('refactor!: 큰 정리')).toBe('큰 정리');
    expect(ticketTitle('fix(trips): 예약 카드')).toBe('예약 카드');
  });
});

describe('ticketIcon', () => {
  const projects = [{ slug: 'bungeoppang', icon: '🐟' }];
  it("uses the app's own icon, then a tool for repo work, then a pin", () => {
    expect(ticketIcon('app:bungeoppang', projects)).toBe('🐟');
    expect(ticketIcon('app:unknown', projects)).toBe('📌');
    expect(ticketIcon('area:repo', projects)).toBe('🛠️');
    expect(ticketIcon('etc', projects)).toBe('📌');
  });
});

describe('ticketTone', () => {
  it('gives each category a stable soft color', () => {
    expect(ticketTone('app:hq')).toBe(ticketTone('app:hq'));
    expect(['blue', 'purple', 'green']).toContain(ticketTone('app:bungeoppang'));
  });
});

describe('doneRecently', () => {
  const now = new Date('2026-12-03T12:00:00Z');
  const issue = (number: number, status: 'done' | 'todo', closedAt: string | null) => ({
    number,
    status,
    closedAt,
  });
  it('lists work finished in the last day, newest first, at most five', () => {
    const issues = [
      issue(1, 'done', '2026-12-03T11:00:00Z'),
      issue(2, 'done', '2026-12-01T11:00:00Z'), // two days ago
      issue(3, 'todo', null),
      issue(4, 'done', '2026-12-03T11:30:00Z'),
      ...[5, 6, 7, 8, 9].map((n) => issue(n, 'done', `2026-12-03T0${n - 4}:00:00Z`)),
    ];
    expect(doneRecently(issues, now).map((i) => i.number)).toEqual([4, 1, 9, 8, 7]);
  });
});

describe('recentActivity (#726)', () => {
  const issue = (number: number, updatedAt: string, more: object = {}) => ({
    number,
    updatedAt,
    ...more,
  });
  const pr = (number: number, updatedAt: string) => ({ number, updatedAt });
  const keys = (list: { kind: string; item: { number: number } }[]) =>
    list.map((a) => `${a.kind} ${a.item.number}`);

  it('shows a finished issue and the PR that closed it as one line', () => {
    const issues = [issue(723, '2026-12-22T13:08:00Z', { prs: [724] })];
    const pulls = [pr(724, '2026-12-22T13:09:00Z'), pr(720, '2026-12-22T10:00:00Z')];
    const list = recentActivity(issues, pulls);
    expect(keys(list)).toEqual(['issue 723', 'pr 720']);
    // The line tells when the work last moved, whichever side moved.
    expect(list[0]!.at).toBe('2026-12-22T13:09:00Z');
  });

  it('leaves out always-open logs and what the page already shows, PRs included', () => {
    const issues = [
      issue(442, '2026-12-22T14:00:00Z', { ongoing: true }),
      issue(723, '2026-12-22T13:08:00Z', { prs: [724] }),
      issue(700, '2026-12-20T00:00:00Z'),
    ];
    const list = recentActivity(issues, [pr(724, '2026-12-22T13:09:00Z')], new Set([723]));
    expect(keys(list)).toEqual(['issue 700']);
  });

  it('keeps the newest five', () => {
    const issues = [1, 2, 3, 4, 5, 6].map((n) => issue(n, `2026-12-0${n}T00:00:00Z`));
    expect(keys(recentActivity(issues, []))).toEqual([
      'issue 6',
      'issue 5',
      'issue 4',
      'issue 3',
      'issue 2',
    ]);
  });
});

describe('trip tickets', () => {
  it('get a plane', () => {
    expect(ticketIcon('area:trips', [])).toBe('✈️');
  });
});

describe('prTitle (PR tab in plain words)', () => {
  it('moves "feat(hq):" into a short tag and drops the trailing issue number', () => {
    expect(prTitle('feat(hq): 릴스를 올린 앱에 ✓ 표시 (#338)')).toEqual({
      title: '릴스를 올린 앱에 ✓ 표시',
      tag: '기능 · 대시보드',
    });
    expect(prTitle('fix(trips): 클라이밍장 핀')).toEqual({
      title: '클라이밍장 핀',
      tag: '수정 · 여행',
    });
    expect(prTitle('chore: 정리')).toEqual({ title: '정리', tag: '정리' });
  });
  it('names known scopes in short Korean, since folder names read as jargon and get cut (#698)', () => {
    const tag = (raw: string) => prTitle(raw).tag;
    expect(tag('fix(bungeoppang): 손님')).toBe('수정 · 붕어빵');
    expect(tag('fix(reels): 댓글')).toBe('수정 · 릴스');
    expect(tag('feat(hq): 홈')).toBe('기능 · 대시보드');
    expect(tag('chore(repo): 규칙')).toBe('정리 · 레포');
    expect(tag('fix(utils): 검사')).toBe('수정 · 공용');
    expect(tag('fix(ui-check): 다크')).toBe('수정 · 화면 검사');
    expect(tag('fix(HQ): 대문자')).toBe('수정 · 대시보드');
  });
  it('keeps a scope it does not know', () => {
    expect(prTitle('feat(newapp): 첫 화면').tag).toBe('기능 · newapp');
  });
  it('leaves other titles alone', () => {
    expect(prTitle('그냥 제목')).toEqual({ title: '그냥 제목', tag: null });
  });
});
