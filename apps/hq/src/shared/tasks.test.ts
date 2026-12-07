import { describe, expect, it } from 'vitest';
import { checkNewTask, checkStatus, newTaskIssue } from './tasks.ts';

describe('checkNewTask', () => {
  it('takes a one-line title and a kind (기능 by default)', () => {
    expect(checkNewTask({ title: '  여행 지도 핀  ' })).toEqual({
      title: '여행 지도 핀',
      kind: 'feat',
    });
    expect(checkNewTask({ title: '로그인 버그', kind: 'fix' })).toEqual({
      title: '로그인 버그',
      kind: 'fix',
    });
  });
  it('refuses empty, too long, or unknown kinds', () => {
    expect(checkNewTask({ title: '   ' })).toBeNull();
    expect(checkNewTask({ title: 'x'.repeat(81) })).toBeNull();
    expect(checkNewTask({ title: 'a', kind: 'evil' })).toBeNull();
    expect(checkNewTask({ title: 'a', kind: 'toString' })).toBeNull();
    expect(checkNewTask(null)).toBeNull();
  });
});

describe('newTaskIssue', () => {
  it('becomes an issue in the repo template with type and priority labels', () => {
    const i = newTaskIssue(
      { title: '여행 지도 핀', kind: 'feat' },
      new Date('2026-12-07T03:00:00Z'),
    );
    expect(i.title).toBe('여행 지도 핀');
    expect(i.labels).toEqual(['type:feat', 'priority:normal']);
    expect(i.body).toContain('## 목표');
    expect(i.body).toContain('대시보드에서 추가 (2026-12-07)');
  });
});

describe('checkStatus', () => {
  it('knows the three board columns only', () => {
    expect(checkStatus({ status: 'in_progress' })).toBe('in_progress');
    expect(checkStatus({ status: 'done' })).toBe('done');
    expect(checkStatus({ status: 'blocked' })).toBeNull();
  });
});
