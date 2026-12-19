import type { Issue, IssueStatus, PullRequest, RawIssue, RawPullRequest, Stats } from './types.ts';
import { categoryOf, issueSummary, userAsks } from './work.ts';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const BLOCKED_LABEL = 'blocked';
/** Logs and ask lists that stay open for good (#325, #424, #442): not work left to do (#654). */
export const ONGOING_LABEL = 'ongoing';

const BOARD_STATUS: Record<string, IssueStatus> = {
  Todo: 'todo',
  'In Progress': 'in_progress',
  Done: 'done',
};

function statusOf(raw: RawIssue): IssueStatus {
  if (raw.state === 'CLOSED') return 'done';
  for (const item of raw.projectItems?.nodes ?? []) {
    const status = BOARD_STATUS[item.fieldValueByName?.name ?? ''];
    if (status) return status;
  }
  const hasOpenPr = raw.closedByPullRequestsReferences.nodes.some((pr) => pr.state === 'OPEN');
  return hasOpenPr ? 'in_progress' : 'todo';
}

function asksOf(raw: RawIssue): { asks?: string[] } {
  if (raw.closedAt) return {};
  const asks = userAsks(
    raw.body,
    raw.labels.nodes.map((l) => l.name),
  );
  return asks.length ? { asks } : {};
}

export function toIssue(raw: RawIssue): Issue {
  const labels = raw.labels.nodes;
  return {
    number: raw.number,
    title: raw.title,
    url: raw.url,
    status: statusOf(raw),
    blocked: labels.some((label) => label.name === BLOCKED_LABEL),
    labels,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    closedAt: raw.closedAt,
    summary: issueSummary(raw.body),
    category: categoryOf(labels.map((label) => label.name)),
    ...asksOf(raw),
    ...(labels.some((label) => label.name === ONGOING_LABEL) ? { ongoing: true as const } : {}),
  };
}

export function toPullRequest(raw: RawPullRequest): PullRequest {
  return {
    number: raw.number,
    title: raw.title,
    url: raw.url,
    state: raw.state.toLowerCase() as PullRequest['state'],
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    mergedAt: raw.mergedAt,
    additions: raw.additions,
    deletions: raw.deletions,
  };
}

export function summarize(issues: Issue[], pullRequests: PullRequest[], now: Date): Stats {
  const weekAgo = now.getTime() - WEEK_MS;
  const withinWeek = (iso: string | null) => iso !== null && Date.parse(iso) >= weekAgo;

  const stats: Stats = {
    todo: 0,
    inProgress: 0,
    blocked: 0,
    doneThisWeek: 0,
    openPullRequests: 0,
    mergedThisWeek: 0,
  };

  for (const issue of issues) {
    if (issue.ongoing) continue;
    if (issue.status === 'todo') stats.todo++;
    else if (issue.status === 'in_progress') stats.inProgress++;
    else if (withinWeek(issue.closedAt)) stats.doneThisWeek++;
    if (issue.blocked && issue.status !== 'done') stats.blocked++;
  }

  for (const pr of pullRequests) {
    if (pr.state === 'open') stats.openPullRequests++;
    else if (pr.state === 'merged' && withinWeek(pr.mergedAt)) stats.mergedThisWeek++;
  }

  return stats;
}
