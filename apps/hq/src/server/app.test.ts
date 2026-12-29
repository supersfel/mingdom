import { describe, expect, it, vi } from 'vitest';
import { createApp } from './app.ts';
import { fakeD1 } from './sqlite-d1.ts';
import type { RepoSnapshot } from './github.ts';
import type { Overview } from '../shared/types.ts';

const snapshot: RepoSnapshot = {
  issues: [
    {
      number: 6,
      title: '대시보드',
      url: 'https://github.com/o/r/issues/6',
      state: 'OPEN',
      createdAt: '2026-12-01T00:00:00Z',
      updatedAt: '2026-12-02T00:00:00Z',
      closedAt: null,
      labels: { nodes: [] },
      closedByPullRequestsReferences: { nodes: [{ state: 'OPEN' }] },
    },
  ],
  pullRequests: [],
  projectFiles: [{ slug: 'hq', text: '---\nname: HQ\nstatus: 개발\n---\n# HQ\n\n소개' }],
  closedTotal: 278,
  closedByCategory: { etc: 120 },
};

const now = () => new Date('2026-12-02T12:00:00Z');

it('shows the whole-week counts, not just the listed items (#725)', async () => {
  const app = createApp({
    repo: 'o/r',
    loadSnapshot: async () => ({ ...snapshot, week: { done: 130, merged: 97 } }),
    now,
  });
  const body = (await (await app.request('/api/overview')).json()) as Overview;
  expect(body.stats).toMatchObject({ doneThisWeek: 130, mergedThisWeek: 97 });
});

describe('authentication', () => {
  it('returns 401 and never loads GitHub data without a token', async () => {
    const loadSnapshot = vi.fn(async () => snapshot);
    const app = createApp({ repo: 'o/r', loadSnapshot, getToken: async () => null, now });
    const res = await app.request('/api/overview');

    expect(res.status).toBe(401);
    expect(loadSnapshot).not.toHaveBeenCalled();
  });

  it('passes the request token to the loader', async () => {
    const loadSnapshot = vi.fn(async (_token: string) => snapshot);
    const app = createApp({ repo: 'o/r', loadSnapshot, getToken: async () => 'tok', now });
    await app.request('/api/overview');
    expect(loadSnapshot).toHaveBeenCalledWith('tok');
  });
});

describe('GET /api/overview', () => {
  it('returns issues, stats and project cards', async () => {
    const app = createApp({ repo: 'o/r', loadSnapshot: async () => snapshot, now });
    const res = await app.request('/api/overview');

    expect(res.status).toBe(200);
    const body = (await res.json()) as Overview;
    expect(body.repo).toBe('o/r');
    expect(body.issues[0]?.status).toBe('in_progress');
    expect(body.stats.inProgress).toBe(1);
    expect(body.doneTotal).toBe(278);
    // #642: each area's done count is the whole-repo count, not just the listed ones.
    expect(body.categoryDone).toEqual({ etc: 120 });
    expect(body.categories.find((c) => c.key === 'etc')?.counts.done).toBe(120);
    expect(body.projects).toEqual([
      { slug: 'hq', name: 'HQ', status: '개발', url: null, icon: 'H', summary: '소개' },
    ]);
    expect(body.categories).toEqual([
      {
        key: 'etc',
        name: '기타',
        description: '아직 분류하지 않은 작업',
        counts: { todo: 0, inProgress: 1, done: 120 },
      },
    ]);
  });

  it('caches the GitHub snapshot so rapid reloads do not hit the API', async () => {
    const loadSnapshot = vi.fn(async () => snapshot);
    const app = createApp({ repo: 'o/r', loadSnapshot, now, cacheMs: 30_000 });

    await app.request('/api/overview');
    await app.request('/api/overview');
    expect(loadSnapshot).toHaveBeenCalledTimes(1);
  });

  it('never lets a stuck request block later ones (Workers: a promise from an ended request never settles)', async () => {
    let call = 0;
    const loadSnapshot = vi.fn(async () => {
      call += 1;
      if (call === 1) return new Promise<never>(() => {}); // the first caller went away mid-request
      return snapshot;
    });
    const app = createApp({ repo: 'o/r', loadSnapshot, now });

    void app.request('/api/overview');
    const res = await app.request('/api/overview');
    expect(res.status).toBe(200);
    expect(loadSnapshot).toHaveBeenCalledTimes(2);
  });

  it('refetches once the cache expires', async () => {
    let t = now().getTime();
    const loadSnapshot = vi.fn(async () => snapshot);
    const app = createApp({ repo: 'o/r', loadSnapshot, now: () => new Date(t), cacheMs: 1000 });

    await app.request('/api/overview');
    t += 1001;
    await app.request('/api/overview');
    expect(loadSnapshot).toHaveBeenCalledTimes(2);
  });

  it('hides upstream error details from the client', async () => {
    const app = createApp({
      repo: 'o/r',
      loadSnapshot: async () => {
        throw new Error('secret token ghp_xxx rejected');
      },
      now,
      logError: () => {},
    });
    const res = await app.request('/api/overview');

    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain('ghp_');
  });

  it('does not cache failures', async () => {
    const loadSnapshot = vi
      .fn<() => Promise<RepoSnapshot>>()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(snapshot);
    const app = createApp({ repo: 'o/r', loadSnapshot, now, logError: () => {} });

    expect((await app.request('/api/overview')).status).toBe(502);
    expect((await app.request('/api/overview')).status).toBe(200);
  });

  it('sets basic security headers', async () => {
    const app = createApp({ repo: 'o/r', loadSnapshot: async () => snapshot, now });
    const res = await app.request('/api/overview');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('cache-control')).toContain('no-store');
  });

  it('answers unknown API paths with a JSON 404 instead of falling through to the SPA', async () => {
    const app = createApp({ repo: 'o/r', loadSnapshot: async () => snapshot, now });
    app.get('*', (c) => c.html('<html>spa</html>')); // what node.ts adds after the API
    const res = await app.request('/api/nope');
    expect(res.status).toBe(404);
    expect(res.headers.get('content-type')).toContain('application/json');
  });

  it('sends a strict content security policy on every route', async () => {
    const app = createApp({ repo: 'o/r', loadSnapshot: async () => snapshot, now });
    const csp = (await app.request('/anything')).headers.get('content-security-policy') ?? '';
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    // Only our own apps may be shown inside (the "내 앱" viewer).
    expect(csp).toContain('frame-src https://*.supersfel.workers.dev');
    // Place photos come only from Wikimedia.
    const img = csp.split(';').find((d) => d.trim().startsWith('img-src')) ?? '';
    expect(img).toContain('https://thumb.wikimedia.org');
    // Trip map pins (#163): OpenStreetMap tiles only.
    expect(img).toContain('https://cyberjapandata.gsi.go.jp');
    // Day trips in Korea (#1002): map tiles and the shops' own Naver photos.
    expect(img).toContain('https://tile.openstreetmap.org');
    expect(img).toContain('https://search.pstatic.net');
    expect(img).not.toContain('*');
  });

  it('lets the page call only itself plus the keyless weather and exchange-rate APIs (#353, #355)', async () => {
    const app = createApp({ repo: 'o/r', loadSnapshot: async () => snapshot, now });
    const csp = (await app.request('/anything')).headers.get('content-security-policy') ?? '';
    const connect = csp.split(';').find((d) => d.trim().startsWith('connect-src')) ?? '';
    expect(connect.trim().split(/\s+/).slice(1).sort()).toEqual([
      "'self'",
      'https://api.frankfurter.dev',
      'https://api.open-meteo.com',
    ]);
  });

  it('lets only our own apps, Google Maps (the trip map) and YouTube scenes (#568) load inside a frame', async () => {
    const app = createApp({ repo: 'o/r', loadSnapshot: async () => snapshot, now });
    const csp = (await app.request('/anything')).headers.get('content-security-policy') ?? '';
    const frameSrc = csp.split(';').find((d) => d.trim().startsWith('frame-src')) ?? '';
    expect(frameSrc.trim().split(/\s+/).slice(1).sort()).toEqual([
      'https://*.supersfel.workers.dev',
      'https://maps.google.com',
      'https://www.google.com',
      'https://www.youtube-nocookie.com',
    ]);
  });
});

describe('GET /api/reels', () => {
  const rel = (tag: string, created: string) => ({
    tag_name: tag,
    name: tag,
    body: '<!-- reel {"format":"card","seconds":20} -->',
    created_at: created,
    html_url: `https://github.com/o/r/releases/tag/${tag}`,
    assets: [{ name: 'reel.mp4', browser_download_url: `https://github.com/${tag}.mp4`, size: 1 }],
  });

  it('lists only reels, newest first', async () => {
    const loadReleases = vi.fn(async () => [
      rel('reels/a', '2026-12-06T00:00:00Z'),
      rel('v1.0.0', '2026-12-08T00:00:00Z'),
      rel('reels/b', '2026-12-07T00:00:00Z'),
    ]);
    const app = createApp({ repo: 'o/r', loadSnapshot: async () => snapshot, loadReleases, now });
    const res = await app.request('/api/reels');
    expect(res.status).toBe(200);
    const body = (await res.json()) as { reels: { tag: string }[] };
    expect(body.reels.map((r) => r.tag)).toEqual(['reels/b', 'reels/a']);
  });

  it('needs sign-in', async () => {
    const loadReleases = vi.fn(async () => []);
    const app = createApp({
      repo: 'o/r',
      loadSnapshot: async () => snapshot,
      loadReleases,
      getToken: async () => null,
      now,
    });
    expect((await app.request('/api/reels')).status).toBe(401);
    expect(loadReleases).not.toHaveBeenCalled();
  });

  it('reuses the list for a short while instead of asking GitHub every time', async () => {
    const loadReleases = vi.fn(async () => [rel('reels/a', '2026-12-06T00:00:00Z')]);
    const app = createApp({ repo: 'o/r', loadSnapshot: async () => snapshot, loadReleases, now });
    await app.request('/api/reels');
    await app.request('/api/reels');
    expect(loadReleases).toHaveBeenCalledTimes(1);
  });
});

describe('GET /api/reels channel ops (#423)', () => {
  const opsRel = {
    tag_name: 'reels-ops',
    name: '릴스 운영 지표',
    body: '',
    created_at: '2026-12-11T00:00:00Z',
    html_url: 'https://github.com/o/r/releases/tag/reels-ops',
    assets: [
      { name: 'ops.json', browser_download_url: 'https://github.com/o/r/ops.json', size: 9 },
    ],
  };
  const ops = { updatedAt: '2026-12-11', channel: { subs: 7, views90: 10, pace: {} }, ypp: [] };

  it('adds the channel numbers from ops.json, without listing the release as a reel', async () => {
    const fetchAsset = vi.fn(async () => new Response(JSON.stringify(ops)));
    const app = createApp({
      repo: 'o/r',
      loadSnapshot: async () => snapshot,
      loadReleases: async () => [opsRel],
      fetchAsset,
      now,
    });
    const body = (await (await app.request('/api/reels')).json()) as {
      reels: unknown[];
      ops: { subs: number } | null;
    };
    expect(body.reels).toEqual([]);
    expect(body.ops?.subs).toBe(7);
    expect(fetchAsset).toHaveBeenCalledWith('https://github.com/o/r/ops.json');
  });

  it('still lists reels when ops.json is missing or broken', async () => {
    const app = createApp({
      repo: 'o/r',
      loadSnapshot: async () => snapshot,
      loadReleases: async () => [opsRel],
      fetchAsset: async () => new Response('nope', { status: 500 }),
      now,
    });
    const res = await app.request('/api/reels');
    expect(res.status).toBe(200);
    expect(((await res.json()) as { ops: unknown }).ops).toBeNull();
  });

  it('takes the plan from strategy.json and lists what is stuck (#321)', async () => {
    const rel = {
      ...opsRel,
      assets: [
        ...opsRel.assets,
        {
          name: 'strategy.json',
          browser_download_url: 'https://github.com/o/r/strategy.json',
          size: 9,
        },
      ],
    };
    const app = createApp({
      repo: 'o/r',
      loadSnapshot: async () => snapshot,
      loadReleases: async () => [rel],
      loadOpenIssues: async () => [
        {
          number: 9,
          title: '릴스 자동 실행 실패',
          html_url: 'u9',
          body: '',
          labels: [{ name: 'app:reels' }, { name: 'blocked' }],
        },
      ],
      fetchAsset: async (u) =>
        new Response(
          JSON.stringify(
            u.endsWith('strategy.json')
              ? { perDay: 3, log: [{ date: '2026-12-11', decision: '하루 3개', why: '느림' }] }
              : ops,
          ),
        ),
      now,
    });
    const body = (await (await app.request('/api/reels')).json()) as {
      ops: { perDay: number; last: { decision: string } };
      alerts: { text: string }[];
    };
    expect(body.ops.perDay).toBe(3);
    expect(body.ops.last.decision).toBe('하루 3개');
    expect(body.alerts.map((a) => a.text)).toEqual(['#9 릴스 자동 실행 실패']);
  });

  it('an issues hiccup leaves the list and numbers alone', async () => {
    const app = createApp({
      repo: 'o/r',
      loadSnapshot: async () => snapshot,
      loadReleases: async () => [opsRel],
      loadOpenIssues: async () => {
        throw new Error('boom');
      },
      fetchAsset: async () => new Response(JSON.stringify(ops)),
      now,
    });
    const body = (await (await app.request('/api/reels')).json()) as { alerts: unknown[] };
    expect(body.alerts).toEqual([]);
  });
});

describe('GET /api/reels/video (#319: phone shares the file to YouTube/Instagram/TikTok)', () => {
  const tag = 'reels/20261208-1606-story';
  const loadReleases = async () => [
    {
      tag_name: tag,
      name: '층간소음',
      body: '',
      created_at: '2026-12-08T07:06:00Z',
      html_url: `https://github.com/o/r/releases/tag/${tag}`,
      assets: [
        { name: 'reel.mp4', browser_download_url: 'https://github.com/o/r/reel.mp4', size: 3 },
      ],
    },
  ];
  const base = { repo: 'o/r', loadSnapshot: async () => snapshot, loadReleases, now };

  it('streams the video of a listed reel from the same origin', async () => {
    const fetchAsset = vi.fn(async () => new Response('mp4', { status: 200 }));
    const app = createApp({ ...base, fetchAsset });
    const res = await app.request(`/api/reels/video?tag=${encodeURIComponent(tag)}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('video/mp4');
    expect(res.headers.get('cache-control')).not.toMatch(/public/);
    expect(await res.text()).toBe('mp4');
    expect(fetchAsset).toHaveBeenCalledWith('https://github.com/o/r/reel.mp4');
  });

  it('fetches nothing for a tag that is not one of our reels, or without sign-in', async () => {
    const fetchAsset = vi.fn(async () => new Response('x'));
    const app = createApp({ ...base, fetchAsset });
    expect((await app.request('/api/reels/video?tag=..%2Fetc')).status).toBe(400);
    expect((await app.request('/api/reels/video?tag=reels%2F20261201-0000-card')).status).toBe(404);
    const out = createApp({ ...base, fetchAsset, getToken: async () => null });
    expect((await out.request(`/api/reels/video?tag=${encodeURIComponent(tag)}`)).status).toBe(401);
    expect(fetchAsset).not.toHaveBeenCalled();
  });

  it('says so when GitHub does not hand the file over', async () => {
    const app = createApp({ ...base, fetchAsset: async () => new Response('', { status: 500 }) });
    expect((await app.request(`/api/reels/video?tag=${encodeURIComponent(tag)}`)).status).toBe(502);
  });
});

describe('reel requests API', () => {
  const base = { repo: 'o/r', loadSnapshot: async () => snapshot, now };

  it('creates a labelled issue for a valid request', async () => {
    const createIssue = vi.fn(async () => ({ number: 300 }));
    const app = createApp({ ...base, createIssue });
    const res = await app.request('/api/reels/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic: '탕수육 부먹 찍먹', format: 'auto' }),
    });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ number: 300 });
    expect(createIssue).toHaveBeenCalledWith(
      '',
      expect.objectContaining({ title: '릴스 요청: 탕수육 부먹 찍먹', labels: ['reels:request'] }),
    );
  });

  it('refuses bad input and non-JSON posts', async () => {
    const createIssue = vi.fn(async () => ({ number: 1 }));
    const app = createApp({ ...base, createIssue });
    const bad = await app.request('/api/reels/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic: 'x', format: 'movie' }),
    });
    expect(bad.status).toBe(400);
    const form = await app.request('/api/reels/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'topic=x&format=auto',
    });
    expect(form.status).toBe(415);
    expect(createIssue).not.toHaveBeenCalled();
  });

  it('needs sign-in to ask', async () => {
    const createIssue = vi.fn(async () => ({ number: 1 }));
    const app = createApp({ ...base, createIssue, getToken: async () => null });
    const res = await app.request('/api/reels/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic: '', format: 'auto' }),
    });
    expect(res.status).toBe(401);
    expect(createIssue).not.toHaveBeenCalled();
  });

  it('lists open requests next to the reels, and shows a new one right away', async () => {
    let open = [
      {
        number: 299,
        title: '릴스 요청: 오늘 화제에서',
        body: '<!-- reel-request {"topic":"","format":"auto"} -->',
        created_at: '2026-12-07T01:00:00Z',
        labels: [{ name: 'reels:request' }],
      },
    ];
    const loadRequests = vi.fn(async () => open);
    const createIssue = vi.fn(async () => {
      open = [...open, { ...open[0]!, number: 300 }];
      return { number: 300 };
    });
    const app = createApp({ ...base, loadRequests, createIssue });
    const first = (await (await app.request('/api/reels')).json()) as {
      requests: { number: number }[];
    };
    expect(first.requests.map((r) => r.number)).toEqual([299]);
    await app.request('/api/reels/requests', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ topic: '', format: 'auto' }),
    });
    const after = (await (await app.request('/api/reels')).json()) as {
      requests: { number: number }[];
    };
    expect(after.requests.map((r) => r.number)).toEqual([300, 299]);
  });
});

describe('push routes in the app (#262)', () => {
  const loadSnapshot = async () => snapshot;
  it('are there when D1 is, and absent on the local server', async () => {
    const withDb = createApp({
      repo: 'o/r',
      loadSnapshot,
      getToken: async () => 'tok',
      now,
      db: fakeD1(),
    });
    expect((await withDb.request('/api/push/key')).status).toBe(200);
    const local = createApp({ repo: 'o/r', loadSnapshot, getToken: async () => 'tok', now });
    expect((await local.request('/api/push/key')).status).toBe(404);
  });
});

describe('task editing (#11)', () => {
  const loadSnapshot = vi.fn(async () => snapshot);
  const json = (method: string, body: unknown) => ({
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  it('adds a to-do as a labelled issue on the board (Todo)', async () => {
    const createIssue = vi.fn(async () => ({ number: 300 }));
    const moveTask = vi.fn(async () => {});
    const app = createApp({
      repo: 'o/r',
      loadSnapshot,
      getToken: async () => 'tok',
      now,
      createIssue,
      moveTask,
    });
    const res = await app.request(
      '/api/tasks',
      json('POST', { title: '여행 지도 핀', kind: 'feat' }),
    );
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ number: 300 });
    expect(createIssue).toHaveBeenCalledWith(
      'tok',
      expect.objectContaining({ title: '여행 지도 핀', labels: ['type:feat', 'priority:normal'] }),
    );
    expect(moveTask).toHaveBeenCalledWith('tok', 300, 'todo');
  });

  it('moves a to-do between columns', async () => {
    const moveTask = vi.fn(async () => {});
    const app = createApp({
      repo: 'o/r',
      loadSnapshot,
      getToken: async () => 'tok',
      now,
      moveTask,
    });
    expect((await app.request('/api/tasks/5', json('PATCH', { status: 'done' }))).status).toBe(204);
    expect(moveTask).toHaveBeenCalledWith('tok', 5, 'done');
    expect((await app.request('/api/tasks/5', json('PATCH', { status: 'nope' }))).status).toBe(400);
    expect((await app.request('/api/tasks/abc', json('PATCH', { status: 'done' }))).status).toBe(
      400,
    );
  });

  it('needs sign-in and JSON', async () => {
    const moveTask = vi.fn(async () => {});
    const out = createApp({ repo: 'o/r', loadSnapshot, getToken: async () => null, now, moveTask });
    expect((await out.request('/api/tasks/5', json('PATCH', { status: 'done' }))).status).toBe(401);
    const app = createApp({
      repo: 'o/r',
      loadSnapshot,
      getToken: async () => 'tok',
      now,
      moveTask,
    });
    expect(
      (await app.request('/api/tasks/5', { method: 'PATCH', body: 'status=done' })).status,
    ).toBe(415);
    expect(moveTask).not.toHaveBeenCalled();
  });
});
