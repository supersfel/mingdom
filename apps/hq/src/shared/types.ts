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
  /** One-line description from the issue's "목표" section. */
  summary: string;
  /** Big bucket: "app:<name>", "area:<name>" or "etc". */
  category: string;
  /** Open items only the user can do (unchecked boxes of a needs:user issue, #325). */
  asks?: string[];
  /** Always-open log or ask list (label `ongoing`, #654): listed, but never counted as work. */
  ongoing?: true;
  /** Numbers of the PRs that close it, so the same work is not listed twice (#726). */
  prs?: number[];
}

export interface Category {
  key: string;
  name: string;
  description: string;
  counts: { todo: number; inProgress: number; done: number };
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
  /** One symbol (emoji or letter) for the app shortcut. */
  icon: string;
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

/** Work finished in the last 7 days, counted by GitHub; a count that failed is missing. */
export interface WeekCounts {
  done?: number;
  merged?: number;
}

export interface Overview {
  repo: string;
  fetchedAt: string;
  stats: Stats;
  issues: Issue[];
  categories: Category[];
  pullRequests: PullRequest[];
  projects: ProjectCard[];
  /** Every closed issue in the repo; `issues` holds only the latest 100 closed ones (#640). */
  doneTotal?: number;
  /** Every closed issue counted by area (#642); missing when only the listed ones could be counted. */
  categoryDone?: Record<string, number>;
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
  closedByPullRequestsReferences: {
    nodes: { number?: number; state: 'OPEN' | 'CLOSED' | 'MERGED' }[];
  };
  body?: string;
  /** Status column on the GitHub Projects board, when the issue is on one. */
  projectItems?: { nodes: { fieldValueByName: { name?: string } | null }[] };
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
