import type { RawRelease, RawRequestIssue } from '../shared/reels.ts';
import type { RawIssue, RawPullRequest } from '../shared/types.ts';

export interface RepoSnapshot {
  issues: RawIssue[];
  pullRequests: RawPullRequest[];
  projectFiles: { slug: string; text: string }[];
}

export interface FetchSnapshotOptions {
  token: string;
  /** "owner/name" */
  repo: string;
  fetchImpl?: typeof fetch;
}

const ENDPOINT = 'https://api.github.com/graphql';
const REPO_PATTERN = /^([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+)$/;
const TIMEOUT_MS = 10_000;

// One round trip for everything the dashboard needs.
const QUERY = /* GraphQL */ `
  query Dashboard($owner: String!, $name: String!) {
    repository(owner: $owner, name: $name) {
      issues(first: 100, orderBy: { field: UPDATED_AT, direction: DESC }) {
        nodes {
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
              state
            }
          }
        }
      }
      pullRequests(first: 30, orderBy: { field: UPDATED_AT, direction: DESC }) {
        nodes {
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
`;

interface TreeEntry {
  name: string;
  type: string;
  object: { entries?: { name: string; object: { text?: string | null } | null }[] } | null;
}

interface QueryResult {
  data?: {
    repository: {
      issues: { nodes: RawIssue[] };
      pullRequests: { nodes: RawPullRequest[] };
      apps: { entries: TreeEntry[] } | null;
    } | null;
  };
  errors?: { message: string }[];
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
}: FetchSnapshotOptions): Promise<RepoSnapshot> {
  const match = REPO_PATTERN.exec(repo);
  if (!match) throw new Error(`Invalid repo "${repo}", expected owner/name`);
  const [, owner, name] = match;

  const res = await fetchImpl(ENDPOINT, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'user-agent': 'mingdom-hq',
    },
    body: JSON.stringify({ query: QUERY, variables: { owner, name } }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401) throw new GitHubAuthError();
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);

  const json = (await res.json()) as QueryResult;
  if (json.errors?.length) throw new Error(json.errors.map((e) => e.message).join('; '));
  const repository = json.data?.repository;
  if (!repository) throw new Error('Repository not found');

  const projectFiles = (repository.apps?.entries ?? []).flatMap((entry) => {
    if (entry.type !== 'tree') return [];
    const card = entry.object?.entries?.find((file) => file.name === 'PROJECT.md');
    const text = card?.object?.text;
    return typeof text === 'string' ? [{ slug: entry.name, text }] : [];
  });

  return {
    issues: repository.issues.nodes,
    pullRequests: repository.pullRequests.nodes,
    projectFiles,
  };
}

/** The repo's latest releases (REST), where finished reels are stored. */
export async function fetchReleases({
  token,
  repo,
  fetchImpl = fetch,
}: FetchSnapshotOptions): Promise<RawRelease[]> {
  if (!REPO_PATTERN.test(repo)) throw new Error(`Invalid repo "${repo}", expected owner/name`);
  const res = await fetchImpl(`https://api.github.com/repos/${repo}/releases?per_page=50`, {
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'mingdom-hq',
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401) throw new GitHubAuthError();
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  return (await res.json()) as RawRelease[];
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
