import { describe, expect, it } from 'vitest';
import { toIssue, toPullRequest, summarize } from './issues.ts';
import type { RawIssue, RawPullRequest } from './types.ts';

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

const rawPr = (overrides: Partial<RawPullRequest> = {}): RawPullRequest => ({
  number: 2,
  title: 'P',
  url: 'https://github.com/o/r/pull/2',
  state: 'OPEN',
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
  mergedAt: null,
  additions: 10,
  deletions: 2,
  ...overrides,
});

describe('toIssue', () => {
  it('marks always-open logs and ask lists by the ongoing label (#654)', () => {
    const labels = { nodes: [{ name: 'ongoing', color: '000000' }] };
    expect(toIssue(rawIssue({ labels })).ongoing).toBe(true);
    expect(toIssue(rawIssue()).ongoing).toBeUndefined();
  });

  it('marks an open issue without a linked PR as todo', () => {
    expect(toIssue(rawIssue()).status).toBe('todo');
  });

  it('marks an open issue with an open linked PR as in progress', () => {
    const issue = toIssue(
      rawIssue({ closedByPullRequestsReferences: { nodes: [{ state: 'OPEN' }] } }),
    );
    expect(issue.status).toBe('in_progress');
  });

  it('keeps an open issue as todo when its only linked PR was closed unmerged', () => {
    const issue = toIssue(
      rawIssue({ closedByPullRequestsReferences: { nodes: [{ state: 'CLOSED' }] } }),
    );
    expect(issue.status).toBe('todo');
  });

  it('knows which PRs belong to it (#726)', () => {
    const nodes = [{ number: 724, state: 'MERGED' as const }];
    expect(toIssue(rawIssue({ closedByPullRequestsReferences: { nodes } })).prs).toEqual([724]);
    expect(toIssue(rawIssue()).prs).toBeUndefined();
  });

  it('marks a closed issue as done', () => {
    const issue = toIssue(rawIssue({ state: 'CLOSED', closedAt: '2026-12-02T00:00:00Z' }));
    expect(issue.status).toBe('done');
    expect(issue.closedAt).toBe('2026-12-02T00:00:00Z');
  });

  it('flags issues carrying the blocked label', () => {
    const issue = toIssue(rawIssue({ labels: { nodes: [{ name: 'blocked', color: '000000' }] } }));
    expect(issue.blocked).toBe(true);
  });
});

describe('toPullRequest', () => {
  it('lowercases the state', () => {
    expect(toPullRequest(rawPr({ state: 'MERGED' })).state).toBe('merged');
  });
});

describe('summarize', () => {
  const now = new Date('2026-12-08T12:00:00Z');

  it('counts issues per status and recent completions', () => {
    const issues = [
      toIssue(rawIssue()),
      toIssue(rawIssue({ labels: { nodes: [{ name: 'blocked', color: '000000' }] } })),
      toIssue(rawIssue({ closedByPullRequestsReferences: { nodes: [{ state: 'OPEN' }] } })),
      toIssue(rawIssue({ state: 'CLOSED', closedAt: '2026-12-07T00:00:00Z' })),
      toIssue(rawIssue({ state: 'CLOSED', closedAt: '2026-11-20T00:00:00Z' })),
    ];
    const prs = [
      toPullRequest(rawPr()),
      toPullRequest(rawPr({ state: 'MERGED', mergedAt: '2026-12-06T00:00:00Z' })),
      toPullRequest(rawPr({ state: 'MERGED', mergedAt: '2026-11-01T00:00:00Z' })),
    ];

    expect(summarize(issues, prs, now)).toEqual({
      todo: 2,
      inProgress: 1,
      blocked: 1,
      doneThisWeek: 1,
      openPullRequests: 1,
      mergedThisWeek: 1,
    });
  });

  it('uses the whole-week counts when the lists are cut short (#725)', () => {
    const issues = [toIssue(rawIssue({ state: 'CLOSED', closedAt: '2026-12-07T00:00:00Z' }))];
    const prs = [toPullRequest(rawPr({ state: 'MERGED', mergedAt: '2026-12-06T00:00:00Z' }))];
    expect(summarize(issues, prs, now, { done: 130, merged: 97 })).toMatchObject({
      doneThisWeek: 130,
      mergedThisWeek: 97,
    });
    // GitHub's search lags a little behind: something just finished still counts.
    expect(summarize(issues, prs, now, { done: 0 })).toMatchObject({
      doneThisWeek: 1,
      mergedThisWeek: 1,
    });
  });

  it('leaves always-open logs and ask lists (ongoing, #654) out of the work counts', () => {
    const labels = { nodes: [{ name: 'ongoing', color: '000000' }] };
    const issues = [
      toIssue(rawIssue()),
      toIssue(rawIssue({ labels })),
      toIssue(rawIssue({ labels, closedByPullRequestsReferences: { nodes: [{ state: 'OPEN' }] } })),
    ];
    expect(summarize(issues, [], now)).toMatchObject({ todo: 1, inProgress: 0 });
  });
});
