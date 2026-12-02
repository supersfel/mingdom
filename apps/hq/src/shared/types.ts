export type IssueStatus = 'todo' | 'in_progress' | 'done';

export interface Label {
  name: string;
  color: string;
}

export interface Issue {
  number: number;
  title: string;
  url: string;
  status: IssueStatus;
  blocked: boolean;
  labels: Label[];
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}

export type PullRequestState = 'open' | 'merged' | 'closed';

export interface PullRequest {
  number: number;
  title: string;
  url: string;
  state: PullRequestState;
  createdAt: string;
  updatedAt: string;
  mergedAt: string | null;
  additions: number;
  deletions: number;
}

export interface ProjectCard {
  slug: string;
  name: string;
  status: string;
  url: string | null;
  summary: string;
}

export interface Stats {
  todo: number;
  inProgress: number;
  blocked: number;
  doneThisWeek: number;
  openPullRequests: number;
  mergedThisWeek: number;
}

export interface Overview {
  repo: string;
  fetchedAt: string;
  stats: Stats;
  issues: Issue[];
  pullRequests: PullRequest[];
  projects: ProjectCard[];
}

/** Shapes returned by the GitHub GraphQL API (only the fields we query). */
export interface RawIssue {
  number: number;
  title: string;
  url: string;
  state: 'OPEN' | 'CLOSED';
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  labels: { nodes: Label[] };
  closedByPullRequestsReferences: { nodes: { state: 'OPEN' | 'CLOSED' | 'MERGED' }[] };
}

export interface RawPullRequest {
  number: number;
  title: string;
  url: string;
  state: 'OPEN' | 'CLOSED' | 'MERGED';
  createdAt: string;
  updatedAt: string;
  mergedAt: string | null;
  additions: number;
  deletions: number;
}
