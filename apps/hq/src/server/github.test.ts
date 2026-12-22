import { describe, expect, it, vi } from 'vitest';
import {
  createIssue,
  moveTask,
  fetchReelRequests,
  fetchReleases,
  fetchRepoSnapshot,
  GitHubAuthError,
} from './github.ts';

const graphqlResponse = {
  data: {
    repository: {
      open: { nodes: [{ number: 1, title: 'a' }] },
      closed: { nodes: [] },
      pullRequests: { nodes: [{ number: 2, title: 'b' }] },
      apps: {
        entries: [
          {
            name: 'hq',
            type: 'tree',
            object: { entries: [{ name: 'PROJECT.md', object: { text: '# hq' } }] },
          },
          {
            name: 'no-card',
            type: 'tree',
            object: { entries: [{ name: 'README.md', object: { text: 'x' } }] },
          },
          { name: 'stray.txt', type: 'blob', object: {} },
        ],
      },
    },
  },
};

function mockFetch(body: unknown, status = 200) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

describe('fetchRepoSnapshot', () => {
  it('sends one authenticated GraphQL request and maps the response', async () => {
    const fetchImpl = mockFetch(graphqlResponse);
    // A fresh area count (#642) for the same closed total: no extra page requests.
    const closedMemo = { value: { closedTotal: 0, at: Date.now(), byCategory: {} } };
    const snapshot = await fetchRepoSnapshot({
      fetchImpl,
      token: 't0ken',
      repo: 'o/r',
      closedMemo,
    });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.github.com/graphql');
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer t0ken');
    expect(JSON.parse(init.body as string).variables).toMatchObject({ owner: 'o', name: 'r' });

    expect(snapshot.issues).toEqual([{ number: 1, title: 'a' }]);
    expect(snapshot.pullRequests).toEqual([{ number: 2, title: 'b' }]);
    expect(snapshot.projectFiles).toEqual([{ slug: 'hq', text: '# hq' }]);
  });

  it('asks for issue descriptions and the board Status column', async () => {
    const fetchImpl = mockFetch(graphqlResponse);
    await fetchRepoSnapshot({ fetchImpl, token: 't', repo: 'o/r' });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const query = JSON.parse(init.body as string).query as string;
    expect(query).toMatch(/\bbody\b/);
    expect(query).toContain('fieldValueByName(name: "Status")');
    expect(query).toMatch(/closedByPullRequestsReferences\([^)]*\) \{\s*nodes \{\s*number\b/);
  });

  // #599: only the 100 most recently updated issues came back, so an open issue nobody touched
  // for a while (the board's In Progress #176) vanished from the home screen.
  it('asks for open and closed issues apart so an old open issue is never cut off', async () => {
    const body = structuredClone(graphqlResponse);
    const repo = body.data.repository as Record<string, unknown>;
    repo.open = { nodes: [{ number: 176, title: 'old open', updatedAt: '2026-12-08T00:00:00Z' }] };
    repo.closed = {
      nodes: [
        { number: 598, title: 'new closed', updatedAt: '2026-12-17T00:00:00Z' },
        { number: 500, title: 'mid closed', updatedAt: '2026-12-10T00:00:00Z' },
      ],
    };
    const fetchImpl = mockFetch(body);
    const snapshot = await fetchRepoSnapshot({ fetchImpl, token: 't', repo: 'o/r' });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const query = JSON.parse(init.body as string).query as string;
    expect(query).toMatch(/open: issues\(first: 100, states: OPEN/);
    expect(query).toMatch(/closed: issues\(first: 100, states: CLOSED/);
    // newest first, as before
    expect(snapshot.issues.map((i) => i.number)).toEqual([598, 500, 176]);
  });

  // #640: closed issues come back as the latest 100 only, so the done count stuck at 100.
  it('reports how many issues are closed in all, past the 100 it lists', async () => {
    const body = structuredClone(graphqlResponse);
    const repo = body.data.repository as Record<string, unknown>;
    repo.closed = { totalCount: 278, nodes: [{ number: 5, title: 'done' }] };
    const fetchImpl = mockFetch(body);
    const snapshot = await fetchRepoSnapshot({ fetchImpl, token: 't', repo: 'o/r' });
    const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const query = JSON.parse(init.body as string).query as string;
    expect(query).toMatch(/closed: issues\([^)]*\) \{\s*totalCount/);
    expect(snapshot.closedTotal).toBe(278);
  });

  // #725: the week was counted from the listed 30 PRs and 100 closed issues, so it stuck there.
  describe('counts for the week', () => {
    const now = new Date('2026-12-23T00:00:00Z');
    const withWeek = (over: Record<string, unknown> = {}) => {
      const body = structuredClone(graphqlResponse) as { data: Record<string, unknown> };
      body.data.weekMerged = { issueCount: 97 };
      body.data.weekDone = { issueCount: 130 };
      return { ...body, ...over };
    };

    it('asks GitHub to count what was merged and closed in the last 7 days', async () => {
      const fetchImpl = mockFetch(withWeek());
      const snapshot = await fetchRepoSnapshot({ fetchImpl, token: 't', repo: 'o/r', now });
      const [, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
      const { variables } = JSON.parse(init.body as string);
      expect(variables.weekMerged).toBe('repo:o/r is:pr is:merged merged:>=2026-12-16T00:00:00Z');
      expect(variables.weekDone).toBe(
        'repo:o/r is:issue is:closed closed:>=2026-12-16T00:00:00Z -label:ongoing',
      );
      expect(snapshot.week).toEqual({ merged: 97, done: 130 });
    });

    it('still returns the dashboard when only the counting fails', async () => {
      const body = withWeek({ errors: [{ message: 'search is down', path: ['weekMerged'] }] });
      (body.data as Record<string, unknown>).weekMerged = null;
      const fetchImpl = mockFetch(body);
      const snapshot = await fetchRepoSnapshot({ fetchImpl, token: 't', repo: 'o/r', now });
      expect(snapshot.issues).toHaveLength(1);
      expect(snapshot.week).toEqual({ done: 130 });
    });
  });

  it('keeps an open PR nobody touched for a while, without listing one twice (#725)', async () => {
    const body = structuredClone(graphqlResponse);
    const repo = body.data.repository as Record<string, unknown>;
    repo.pullRequests = {
      nodes: [
        { number: 9, updatedAt: '2026-12-20T00:00:00Z' },
        { number: 8, updatedAt: '2026-12-19T00:00:00Z' },
      ],
    };
    repo.openPullRequests = {
      nodes: [
        { number: 9, updatedAt: '2026-12-20T00:00:00Z' },
        { number: 3, updatedAt: '2026-12-01T00:00:00Z' },
      ],
    };
    const snapshot = await fetchRepoSnapshot({
      fetchImpl: mockFetch(body),
      token: 't',
      repo: 'o/r',
    });
    expect(snapshot.pullRequests.map((pr) => pr.number)).toEqual([9, 8, 3]);
  });

  // #642: areas counted only the latest 100 closed issues, so older areas looked smaller.
  describe('closed issues by area', () => {
    const labels = (...names: string[]) => ({ labels: { nodes: names.map((name) => ({ name })) } });
    const page = (nodes: unknown[], endCursor: string | null) => ({
      data: {
        repository: {
          issues: { pageInfo: { hasNextPage: endCursor !== null, endCursor }, nodes },
        },
      },
    });
    const dashboard = (totalCount: number) => {
      const body = structuredClone(graphqlResponse);
      (body.data.repository as Record<string, unknown>).closed = { totalCount, nodes: [] };
      return body;
    };
    // Answers the dashboard query and each labels page by its cursor.
    function routed(dash: unknown, pages: Record<string, unknown>, failPages = false) {
      return vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        const { query, variables } = JSON.parse(init?.body as string);
        if (!String(query).includes('ClosedLabels')) {
          return new Response(JSON.stringify(dash), { status: 200 });
        }
        if (failPages) return new Response('{}', { status: 502 });
        return new Response(JSON.stringify(pages[variables.after ?? 'start']), { status: 200 });
      });
    }

    it('counts every closed issue by area, page after page', async () => {
      const fetchImpl = routed(dashboard(4), {
        start: page([labels('app:reels'), labels('app:hq', 'area:trips')], 'c1'),
        c1: page([labels('app:reels')], 'c2'),
        c2: page([labels()], null),
      });
      const snapshot = await fetchRepoSnapshot({ fetchImpl, token: 't', repo: 'o/r' });

      expect(fetchImpl).toHaveBeenCalledTimes(4);
      // The dashboard query still goes first.
      const [, first] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
      expect(JSON.parse(first.body as string).query).toContain('fragment IssueFields');
      const [, next] = fetchImpl.mock.calls[2] as unknown as [string, RequestInit];
      expect(JSON.parse(next.body as string).variables).toEqual({
        owner: 'o',
        name: 'r',
        after: 'c1',
      });
      expect(JSON.parse(next.body as string).query).toMatch(/states: CLOSED/);
      // Trips win over app:hq, as on the board.
      expect(snapshot.closedByCategory).toEqual({ 'app:reels': 2, 'area:trips': 1, etc: 1 });
    });

    it('reads the pages once, then again only when the closed total changes', async () => {
      const pages = { start: page([labels('app:hq'), labels('app:hq')], null) };
      const closedMemo = {};
      const first = routed(dashboard(2), pages);
      await fetchRepoSnapshot({ fetchImpl: first, token: 't', repo: 'o/r', closedMemo });
      expect(first).toHaveBeenCalledTimes(2);

      const same = routed(dashboard(2), pages);
      const again = await fetchRepoSnapshot({
        fetchImpl: same,
        token: 't',
        repo: 'o/r',
        closedMemo,
      });
      expect(same).toHaveBeenCalledTimes(1);
      expect(again.closedByCategory).toEqual({ 'app:hq': 2 });

      const closedOne = routed(dashboard(3), {
        start: page([labels('app:hq'), labels('app:hq'), labels('app:reels')], null),
      });
      const after = await fetchRepoSnapshot({
        fetchImpl: closedOne,
        token: 't',
        repo: 'o/r',
        closedMemo,
      });
      expect(closedOne).toHaveBeenCalledTimes(2);
      expect(after.closedByCategory).toEqual({ 'app:hq': 2, 'app:reels': 1 });
    });

    it('still returns the dashboard when counting the pages fails', async () => {
      const fetchImpl = routed(dashboard(278), {}, true);
      const snapshot = await fetchRepoSnapshot({ fetchImpl, token: 't', repo: 'o/r' });
      expect(snapshot.closedTotal).toBe(278);
      expect(snapshot.closedByCategory).toBeUndefined();
    });
  });

  it('returns no project files when apps/ does not exist yet', async () => {
    const body = structuredClone(graphqlResponse);
    (body.data.repository as { apps: unknown }).apps = null;
    const snapshot = await fetchRepoSnapshot({
      fetchImpl: mockFetch(body),
      token: 't',
      repo: 'o/r',
    });
    expect(snapshot.projectFiles).toEqual([]);
  });

  it('throws on HTTP errors', async () => {
    await expect(
      fetchRepoSnapshot({ fetchImpl: mockFetch({}, 401), token: 't', repo: 'o/r' }),
    ).rejects.toThrow('GitHub API 401');
  });

  it('throws on GraphQL errors', async () => {
    const fetchImpl = mockFetch({ errors: [{ message: 'nope' }] });
    await expect(fetchRepoSnapshot({ fetchImpl, token: 't', repo: 'o/r' })).rejects.toThrow('nope');
  });

  it('rejects malformed repo names before calling the API', async () => {
    const fetchImpl = mockFetch(graphqlResponse);
    await expect(fetchRepoSnapshot({ fetchImpl, token: 't', repo: 'bad' })).rejects.toThrow();
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe('fetchRepoSnapshot with a revoked token', () => {
  it('throws GitHubAuthError so the app can ask to sign in again', async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      async () => new Response('Bad credentials', { status: 401 }),
    );
    await expect(fetchRepoSnapshot({ token: 't', repo: 'a/b', fetchImpl })).rejects.toBeInstanceOf(
      GitHubAuthError,
    );
  });
});

describe('fetchReleases', () => {
  it('reads the repo releases with the user token', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      Response.json([{ tag_name: 'reels/a' }]),
    );
    const list = await fetchReleases({ token: 't', repo: 'o/r', fetchImpl });
    expect(list).toEqual([{ tag_name: 'reels/a' }]);
    expect(String(fetchImpl.mock.calls[0]![0])).toBe(
      'https://api.github.com/repos/o/r/releases?per_page=100&page=1',
    );
    const headers = fetchImpl.mock.calls[0]![1]!.headers as Record<string, string>;
    expect(headers.authorization).toBe('Bearer t');
  });

  /** A repo with these releases, newest first, answering like GitHub's REST API. */
  const repoWith = (tags: string[]) =>
    vi.fn(async (input: string | URL | Request) => {
      const url = new URL(String(input));
      const byTag = /\/releases\/tags\/(.+)$/.exec(url.pathname)?.[1];
      if (byTag)
        return tags.includes(byTag)
          ? Response.json({ tag_name: byTag })
          : new Response('', { status: 404 });
      const size = Number(url.searchParams.get('per_page'));
      const page = Number(url.searchParams.get('page') ?? 1);
      return Response.json(
        tags.slice((page - 1) * size, page * size).map((tag_name) => ({ tag_name })),
      );
    });
  const reelTags = (n: number) => Array.from({ length: n }, (_, i) => `reels/${i}`);

  it('reads past the first page, so the channel numbers do not drop off (#730)', async () => {
    const tags = [...reelTags(120), 'reels-ops'];
    const list = await fetchReleases({ token: 't', repo: 'o/r', fetchImpl: repoWith(tags) });
    expect(list.map((r) => r.tag_name)).toEqual(tags);
  });

  it('still finds the channel numbers when they are older than every page it reads (#730)', async () => {
    const fetchImpl = repoWith([...reelTags(900), 'reels-ops']);
    const list = await fetchReleases({ token: 't', repo: 'o/r', fetchImpl });
    expect(list.at(-1)?.tag_name).toBe('reels-ops');
    expect(fetchImpl.mock.calls.length).toBeLessThanOrEqual(4);
  });

  it('shows the reels even when there are no channel numbers yet (#730)', async () => {
    const list = await fetchReleases({
      token: 't',
      repo: 'o/r',
      fetchImpl: repoWith(reelTags(900)),
    });
    expect(list).toHaveLength(300);
  });

  it('throws GitHubAuthError on 401', async () => {
    const fetchImpl = vi.fn(async () => new Response('', { status: 401 }));
    await expect(fetchReleases({ token: 't', repo: 'o/r', fetchImpl })).rejects.toThrow(
      GitHubAuthError,
    );
  });
});

describe('reel request issues', () => {
  it('reads open issues labelled reels:request', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      Response.json([{ number: 1 }, { number: 2, pull_request: {} }]),
    );
    const list = await fetchReelRequests({ token: 't', repo: 'o/r', fetchImpl });
    expect(list).toEqual([{ number: 1 }]);
    expect(String(fetchImpl.mock.calls[0]![0])).toBe(
      'https://api.github.com/repos/o/r/issues?labels=reels%3Arequest&state=open&per_page=30',
    );
  });

  it('files an issue with title, body and labels', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) =>
      Response.json({ number: 9 }, { status: 201 }),
    );
    const out = await createIssue(
      { token: 't', repo: 'o/r', fetchImpl },
      { title: 'a', body: 'b', labels: ['reels:request'] },
    );
    expect(out).toEqual({ number: 9 });
    const init = fetchImpl.mock.calls[0]![1]!;
    expect(init.method).toBe('POST');
    expect(JSON.parse(String(init.body))).toEqual({
      title: 'a',
      body: 'b',
      labels: ['reels:request'],
    });
  });
});

describe('moveTask (#11)', () => {
  type Call = [string, RequestInit | undefined];
  function github(state: 'open' | 'closed') {
    const calls: Call[] = [];
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      calls.push([String(url), init]);
      const u = String(url);
      if (u.endsWith('/issues/5') && (init?.method ?? 'GET') === 'GET')
        return Response.json({ node_id: 'I_5', state });
      if (u.endsWith('/issues/5')) return Response.json({});
      const q = JSON.parse(String(init?.body)) as { query: string };
      if (q.query.includes('addProjectV2ItemById'))
        return Response.json({ data: { addProjectV2ItemById: { item: { id: 'PVTI_1' } } } });
      return Response.json({
        data: { updateProjectV2ItemFieldValue: { projectV2Item: { id: 'PVTI_1' } } },
      });
    });
    return { calls, fetchImpl };
  }

  it('puts the issue on the board column (adding it if needed)', async () => {
    const { calls, fetchImpl } = github('open');
    await moveTask({ token: 't', repo: 'o/r', fetchImpl }, 5, 'in_progress');
    const gql = calls
      .filter(([u]) => u.endsWith('/graphql'))
      .map(([, i]) => JSON.parse(String(i!.body)));
    expect(gql[0].variables).toEqual({ project: 'PVT_kwHOBODxms4BuPN9', content: 'I_5' });
    expect(gql[1].variables).toEqual({
      project: 'PVT_kwHOBODxms4BuPN9',
      item: 'PVTI_1',
      field: 'PVTSSF_lAHOBODxms4BuPN9zhsUqDI',
      option: '47fc9ee4',
    });
    expect(calls.some(([, i]) => i?.method === 'PATCH')).toBe(false);
  });

  it('closes the issue as done, and reopens a done one moved back', async () => {
    const done = github('open');
    await moveTask({ token: 't', repo: 'o/r', fetchImpl: done.fetchImpl }, 5, 'done');
    const close = done.calls.find(([, i]) => i?.method === 'PATCH')!;
    expect(JSON.parse(String(close[1]!.body))).toEqual({
      state: 'closed',
      state_reason: 'completed',
    });

    const back = github('closed');
    await moveTask({ token: 't', repo: 'o/r', fetchImpl: back.fetchImpl }, 5, 'todo');
    const reopen = back.calls.find(([, i]) => i?.method === 'PATCH')!;
    expect(JSON.parse(String(reopen[1]!.body))).toEqual({ state: 'open' });
  });
});
