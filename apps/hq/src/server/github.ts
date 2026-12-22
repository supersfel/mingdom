import type { AlertIssue } from '../shared/reels-report.ts';
import { OPS_TAG } from '../shared/reels-ops.ts';
import type { RawRelease, RawRequestIssue } from '../shared/reels.ts';
import { WEEK_MS } from '../shared/issues.ts';
import type { RawIssue, RawPullRequest, WeekCounts } from '../shared/types.ts';
import { categoryOf } from '../shared/work.ts';

export interface RepoSnapshot {
  issues: RawIssue[];
  pullRequests: RawPullRequest[];
  projectFiles: { slug: string; text: string }[];
  /** Every closed issue in the repo; `issues` holds only the latest 100 of them (#640). */
  closedTotal: number;
  /** Every closed issue counted by area (#642); missing when the older pages could not be read. */
  closedByCategory?: Record<string, number>;
  /** Whole counts for the last 7 days (#725); the lists above are cut to the latest few. */
  week?: WeekCounts;
}

/** The last whole count, kept per instance so older pages are read again only when it changes. */
export interface ClosedMemo {
  value?: { closedTotal: number; at: number; byCategory: Record<string, number> };
}

export interface FetchSnapshotOptions {
  token: string;
  /** "owner/name" */
  repo: string;
  fetchImpl?: typeof fetch;
}

export interface FetchRepoSnapshotOptions extends FetchSnapshotOptions {
  closedMemo?: ClosedMemo;
  now?: Date;
}

// A relabelled old issue keeps the total the same, so the memo also expires.
const CLOSED_MEMO_MS = 30 * 60_000;
// 100 a page; a safety cap so a huge repo never turns one dashboard load into dozens of calls.
const CLOSED_PAGE_CAP = 20;

const CLOSED_LABELS_QUERY = /* GraphQL */ `
  query ClosedLabels($owner: String!, $name: String!, $after: String) {
    repository(owner: $owner, name: $name) {
      issues(
        first: 100
        after: $after
        states: CLOSED
        orderBy: { field: UPDATED_AT, direction: DESC }
      ) {
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          labels(first: 10) {
            nodes {
              name
            }
          }
        }
      }
    }
  }
`;

interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}

type LabelledNode = { labels?: { nodes?: { name: string }[] } | null };

function tally(counts: Record<string, number>, nodes: LabelledNode[]) {
  for (const node of nodes) {
    const key = categoryOf((node.labels?.nodes ?? []).map((label) => label.name));
    counts[key] = (counts[key] ?? 0) + 1;
  }
}

const ENDPOINT = 'https://api.github.com/graphql';
const REPO_PATTERN = /^([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)$/;
const TIMEOUT_MS = 10_000;

// One round trip for everything the dashboard needs.
const QUERY = /* GraphQL */ `
  query Dashboard($owner: String!, $name: String!, $weekMerged: String!, $weekDone: String!) {
    # Counted by GitHub (#725): the lists below hold only the latest 30 PRs and 100 closed issues.
    weekMerged: search(type: ISSUE, query: $weekMerged) {
      issueCount
    }
    weekDone: search(type: ISSUE, query: $weekDone) {
      issueCount
    }
    repository(owner: $owner, name: $name) {
      # Open and closed apart (#599): one "100 most recently updated" list dropped open issues
      # nobody had touched for a while once the repo passed a few hundred issues.
      open: issues(first: 100, states: OPEN, orderBy: { field: UPDATED_AT, direction: DESC }) {
        nodes {
          ...IssueFields
        }
      }
      closed: issues(first: 100, states: CLOSED, orderBy: { field: UPDATED_AT, direction: DESC }) {
        totalCount
        nodes {
          ...IssueFields
        }
      }
      pullRequests(first: 30, orderBy: { field: UPDATED_AT, direction: DESC }) {
        nodes {
          ...PullFields
        }
      }
      # Apart, like the issues: an open PR nobody touched for a while must not drop off (#725).
      openPullRequests: pullRequests(
        first: 30
        states: OPEN
        orderBy: { field: UPDATED_AT, direction: DESC }
      ) {
        nodes {
          ...PullFields
        }
      }
      apps: object(expression: "HEAD:apps") {
        ... on Tree {
          entries {
            name
            type
            object {
              ... on Tree {
                entries {
                  name
                  object {
                    ... on Blob {
                      text
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
  fragment PullFields on PullRequest {
    number
    title
    url
    state
    createdAt
    updatedAt
    mergedAt
    additions
    deletions
  }
  fragment IssueFields on Issue {
    number
    title
    url
    state
    createdAt
    updatedAt
    closedAt
    body
    projectItems(first: 3) {
      nodes {
        fieldValueByName(name: "Status") {
          ... on ProjectV2ItemFieldSingleSelectValue {
            name
          }
        }
      }
    }
    labels(first: 10) {
      nodes {
        name
        color
      }
    }
    closedByPullRequestsReferences(first: 5, includeClosedPrs: true) {
      nodes {
        number
        state
      }
    }
  }
`;

interface TreeEntry {
  name: string;
  type: string;
  object: { entries?: { name: string; object: { text?: string | null } | null }[] } | null;
}

interface QueryResult {
  data?: {
    repository: {
      open: { nodes: RawIssue[] };
      closed: { totalCount?: number; nodes: RawIssue[] };
      pullRequests: { nodes: RawPullRequest[] };
      openPullRequests?: { nodes: RawPullRequest[] };
      apps: { entries: TreeEntry[] } | null;
    } | null;
    weekMerged?: { issueCount: number } | null;
    weekDone?: { issueCount: number } | null;
  };
  errors?: { message: string; path?: (string | number)[] }[];
}

// Nice to have: when GitHub's search fails, the listed items are counted instead.
const OPTIONAL_FIELDS: unknown[] = ['weekMerged', 'weekDone'];

function weekQueries(repo: string, now: Date) {
  const since = new Date(now.getTime() - WEEK_MS).toISOString().replace(/\.\d+Z$/, 'Z');
  return {
    weekMerged: `repo:${repo} is:pr is:merged merged:>=${since}`,
    weekDone: `repo:${repo} is:issue is:closed closed:>=${since} -label:ongoing`,
  };
}

function newestFirst<T extends { updatedAt: string }>(items: T[]): T[] {
  return items.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
}

/** GitHub refused the token (revoked or expired): the user has to sign in again. */
export class GitHubAuthError extends Error {
  constructor() {
    super('GitHub API 401');
    this.name = 'GitHubAuthError';
  }
}

export async function fetchRepoSnapshot({
  token,
  repo,
  fetchImpl = fetch,
  closedMemo,
  now = new Date(),
}: FetchRepoSnapshotOptions): Promise<RepoSnapshot> {
  const match = REPO_PATTERN.exec(repo);
  if (!match) throw new Error(`Invalid repo "${repo}", expected owner/name`);
  const [, owner = '', name = ''] = match;

  // Areas need every closed issue (#642). With no fresh memo the count starts alongside the
  // dashboard query, so a cold load waits for the slower of the two instead of both in a row.
  const memo = closedMemo?.value;
  const fresh = memo && Date.now() - memo.at < CLOSED_MEMO_MS ? memo : undefined;
  const count = () => countClosedByCategory({ token, owner, name, fetchImpl });

  const pending = fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'user-agent': 'mingdom-hq',
    },
    body: JSON.stringify({
      query: QUERY,
      variables: { owner, name, ...weekQueries(repo, now) },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const early = fresh ? undefined : count();
  const res = await pending;
  if (res.status === 401) throw new GitHubAuthError();
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);

  const json = (await res.json()) as QueryResult;
  const errors = (json.errors ?? []).filter((e) => !OPTIONAL_FIELDS.includes(e.path?.[0]));
  if (errors.length) throw new Error(errors.map((e) => e.message).join('; '));
  const repository = json.data?.repository;
  if (!repository) throw new Error('Repository not found');

  const projectFiles = (repository.apps?.entries ?? []).flatMap((entry) => {
    if (entry.type !== 'tree') return [];
    const card = entry.object?.entries?.find((file) => file.name === 'PROJECT.md');
    const text = card?.object?.text;
    return typeof text === 'string' ? [{ slug: entry.name, text }] : [];
  });

  const closedTotal = repository.closed.totalCount ?? repository.closed.nodes.length;
  // Read the older pages again only once an issue was closed or reopened since the memo.
  const closedByCategory =
    fresh?.closedTotal === closedTotal ? fresh.byCategory : await (early ?? count());
  if (closedMemo && closedByCategory && closedByCategory !== fresh?.byCategory) {
    closedMemo.value = { closedTotal, at: Date.now(), byCategory: closedByCategory };
  }

  const pulls = new Map(
    [...repository.pullRequests.nodes, ...(repository.openPullRequests?.nodes ?? [])].map((pr) => [
      pr.number,
      pr,
    ]),
  );
  const merged = json.data?.weekMerged?.issueCount;
  const done = json.data?.weekDone?.issueCount;

  return {
    issues: newestFirst([...repository.open.nodes, ...repository.closed.nodes]),
    pullRequests: newestFirst([...pulls.values()]),
    week: {
      ...(merged === undefined ? {} : { merged }),
      ...(done === undefined ? {} : { done }),
    },
    projectFiles,
    closedTotal,
    ...(closedByCategory ? { closedByCategory } : {}),
  };
}

/**
 * Every closed issue counted by area (#642): labels only, 100 a page. Never throws: when a page
 * fails it returns undefined, the dashboard still loads and one area says "최근".
 */
async function countClosedByCategory(args: {
  token: string;
  owner: string;
  name: string;
  fetchImpl: typeof fetch;
}): Promise<Record<string, number> | undefined> {
  const { token, owner, name, fetchImpl } = args;
  const counts: Record<string, number> = {};
  let after: string | null = null;
  try {
    for (let n = 0; n < CLOSED_PAGE_CAP; n++) {
      const res = await fetchImpl(ENDPOINT, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
          'user-agent': 'mingdom-hq',
        },
        body: JSON.stringify({ query: CLOSED_LABELS_QUERY, variables: { owner, name, after } }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) return undefined;
      const json = (await res.json()) as {
        data?: { repository?: { issues?: { pageInfo: PageInfo; nodes: LabelledNode[] } } };
        errors?: unknown[];
      };
      const issues = json.data?.repository?.issues;
      if (json.errors?.length || !issues) return undefined;
      tally(counts, issues.nodes);
      if (!issues.pageInfo.hasNextPage || !issues.pageInfo.endCursor) return counts;
      after = issues.pageInfo.endCursor;
    }
  } catch {
    return undefined;
  }
  // Past the cap the count would be short: better "최근" than a wrong number.
  return undefined;
}

const RELEASES_PER_PAGE = 100;
/** About three months of reels at three a day; more would only slow the screen down. */
const RELEASE_PAGES = 3;

/**
 * The repo's latest releases (REST), where finished reels are stored. The channel numbers live on
 * one old release (`reels-ops`) that newer reels push down the list, so it is fetched by its tag
 * when the pages no longer reach it (#730).
 */
export async function fetchReleases({
  token,
  repo,
  fetchImpl = fetch,
}: FetchSnapshotOptions): Promise<RawRelease[]> {
  if (!REPO_PATTERN.test(repo)) throw new Error(`Invalid repo "${repo}", expected owner/name`);
  const get = (path: string) =>
    fetchImpl(`https://api.github.com/repos/${repo}/releases${path}`, {
      headers: restHeaders(token),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  const all: RawRelease[] = [];
  for (let page = 1; page <= RELEASE_PAGES; page++) {
    const res = await get(`?per_page=${RELEASES_PER_PAGE}&page=${page}`);
    if (res.status === 401) throw new GitHubAuthError();
    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    const list = (await res.json()) as RawRelease[];
    all.push(...list);
    if (list.length < RELEASES_PER_PAGE) return all;
  }
  if (!all.some((r) => r.tag_name === OPS_TAG)) {
    // The reels still show without it, so a miss here is not an error.
    const res = await get(`/tags/${OPS_TAG}`).catch(() => null);
    if (res?.ok) all.push((await res.json()) as RawRelease);
  }
  return all;
}

const restHeaders = (token: string) => ({
  authorization: `Bearer ${token}`,
  accept: 'application/vnd.github+json',
  'user-agent': 'mingdom-hq',
});

/** Open "릴스 요청" issues (the REST issues list also returns PRs; those are dropped). */
export async function fetchReelRequests({
  token,
  repo,
  fetchImpl = fetch,
}: FetchSnapshotOptions): Promise<RawRequestIssue[]> {
  if (!REPO_PATTERN.test(repo)) throw new Error(`Invalid repo "${repo}", expected owner/name`);
  const url = `https://api.github.com/repos/${repo}/issues?labels=${encodeURIComponent('reels:request')}&state=open&per_page=30`;
  const res = await fetchImpl(url, {
    headers: restHeaders(token),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401) throw new GitHubAuthError();
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const list = (await res.json()) as (RawRequestIssue & { pull_request?: unknown })[];
  return list.filter((i) => !i.pull_request);
}

export async function createIssue(
  { token, repo, fetchImpl = fetch }: FetchSnapshotOptions,
  issue: { title: string; body: string; labels: string[] },
): Promise<{ number: number }> {
  if (!REPO_PATTERN.test(repo)) throw new Error(`Invalid repo "${repo}", expected owner/name`);
  const res = await fetchImpl(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: { ...restHeaders(token), 'content-type': 'application/json' },
    body: JSON.stringify(issue),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401) throw new GitHubAuthError();
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const { number } = (await res.json()) as { number: number };
  return { number };
}

/**
 * The "mingdom" Projects board (CLAUDE.md 1-1). Ids are not secrets; the signed-in token has the
 * `project` scope, so the dashboard moves cards itself (no PROJECT_TOKEN needed).
 */
const BOARD = {
  project: 'PVT_kwHOBODxms4BuPN9',
  field: 'PVTSSF_lAHOBODxms4BuPN9zhsUqDI',
  option: { todo: 'f75ad846', in_progress: '47fc9ee4', done: '98236657' },
} as const;

async function graphql<T>(
  token: string,
  fetchImpl: typeof fetch,
  query: string,
  variables: Record<string, string>,
): Promise<T> {
  const res = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: { ...restHeaders(token), 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401) throw new GitHubAuthError();
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (body.errors?.length || !body.data)
    throw new Error(`GitHub GraphQL: ${body.errors?.[0]?.message}`);
  return body.data;
}

/** Moves a to-do to a board column; done also closes the issue, and leaving done reopens it. */
export async function moveTask(
  { token, repo, fetchImpl = fetch }: FetchSnapshotOptions,
  number: number,
  status: 'todo' | 'in_progress' | 'done',
): Promise<void> {
  if (!REPO_PATTERN.test(repo)) throw new Error(`Invalid repo "${repo}", expected owner/name`);
  if (!Number.isInteger(number) || number < 1) throw new Error('bad issue number');
  const url = `https://api.github.com/repos/${repo}/issues/${number}`;
  const res = await fetchImpl(url, {
    headers: restHeaders(token),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401) throw new GitHubAuthError();
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const issue = (await res.json()) as { node_id: string; state: 'open' | 'closed' };

  const patch =
    status === 'done' && issue.state === 'open'
      ? { state: 'closed', state_reason: 'completed' }
      : status !== 'done' && issue.state === 'closed'
        ? { state: 'open' }
        : null;
  if (patch) {
    const p = await fetchImpl(url, {
      method: 'PATCH',
      headers: { ...restHeaders(token), 'content-type': 'application/json' },
      body: JSON.stringify(patch),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (p.status === 401) throw new GitHubAuthError();
    if (!p.ok) throw new Error(`GitHub API ${p.status}`);
  }

  // Adding an issue that is already on the board returns its existing item.
  const added = await graphql<{ addProjectV2ItemById: { item: { id: string } } }>(
    token,
    fetchImpl,
    `
      mutation ($project: ID!, $content: ID!) {
        addProjectV2ItemById(input: { projectId: $project, contentId: $content }) {
          item {
            id
          }
        }
      }
    `,
    { project: BOARD.project, content: issue.node_id },
  );
  await graphql(
    token,
    fetchImpl,
    `
      mutation ($project: ID!, $item: ID!, $field: ID!, $option: String!) {
        updateProjectV2ItemFieldValue(
          input: {
            projectId: $project
            itemId: $item
            fieldId: $field
            value: { singleSelectOptionId: $option }
          }
        ) {
          projectV2Item {
            id
          }
        }
      }
    `,
    {
      project: BOARD.project,
      item: added.addProjectV2ItemById.item.id,
      field: BOARD.field,
      option: BOARD.option[status],
    },
  );
}

/** Open issues (REST, PRs included; callers drop them). For reels blockers and asks (#321). */
export async function fetchOpenIssues({
  token,
  repo,
  fetchImpl = fetch,
}: FetchSnapshotOptions): Promise<AlertIssue[]> {
  if (!REPO_PATTERN.test(repo)) throw new Error(`Invalid repo "${repo}", expected owner/name`);
  const res = await fetchImpl(
    `https://api.github.com/repos/${repo}/issues?state=open&per_page=100`,
    {
      headers: restHeaders(token),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    },
  );
  if (res.status === 401) throw new GitHubAuthError();
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  return (await res.json()) as AlertIssue[];
}
