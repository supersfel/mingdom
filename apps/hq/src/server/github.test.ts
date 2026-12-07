import { describe, expect, it, vi } from 'vitest';
import { fetchReleases, fetchRepoSnapshot, GitHubAuthError } from './github.ts';

const graphqlResponse = {
  data: {
    repository: {
      issues: { nodes: [{ number: 1, title: 'a' }] },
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
    const snapshot = await fetchRepoSnapshot({ fetchImpl, token: 't0ken', repo: 'o/r' });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.github.com/graphql');
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer t0ken');
    expect(JSON.parse(init.body as string).variables).toEqual({ owner: 'o', name: 'r' });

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
      'https://api.github.com/repos/o/r/releases?per_page=50',
    );
    const headers = fetchImpl.mock.calls[0]![1]!.headers as Record<string, string>;
    expect(headers.authorization).toBe('Bearer t');
  });

  it('throws GitHubAuthError on 401', async () => {
    const fetchImpl = vi.fn(async () => new Response('', { status: 401 }));
    await expect(fetchReleases({ token: 't', repo: 'o/r', fetchImpl })).rejects.toThrow(
      GitHubAuthError,
    );
  });
});
