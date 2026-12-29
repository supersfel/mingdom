import { Hono, type Context } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { summarize, toIssue, toPullRequest } from '../shared/issues.ts';
import { groupCategories } from '../shared/work.ts';
import { parseProjectCard } from '../shared/project-card.ts';
import {
  checkRequest,
  isReelTag,
  requestIssue,
  toReel,
  toRequest,
  type RawRelease,
  type RawRequestIssue,
  type Reel,
  type ReelRequest,
} from '../shared/reels.ts';
import {
  opsAssetUrl,
  strategyAssetUrl,
  toChannelOps,
  withStrategy,
  type ChannelOps,
} from '../shared/reels-ops.ts';
import { reelAlerts, type AlertIssue, type ReelAlert } from '../shared/reels-report.ts';
import type { Overview } from '../shared/types.ts';
import { GitHubAuthError, type RepoSnapshot } from './github.ts';
import { createTripRoutes, type D1Like } from './trip-data.ts';
import { createPushRoutes } from './push.ts';
import { checkNewTask, checkStatus, newTaskIssue } from '../shared/tasks.ts';
import type { IssueStatus } from '../shared/types.ts';

export interface AppOptions {
  repo: string;
  loadSnapshot: (token: string) => Promise<RepoSnapshot>;
  /** GitHub releases, where apps/reels uploads finished reels. Missing = empty list. */
  loadReleases?: (token: string) => Promise<RawRelease[]>;
  /** Open "릴스 요청" issues (label reels:request). Missing = none. */
  loadRequests?: (token: string) => Promise<RawRequestIssue[]>;
  /** Open issues, for what is stuck in the reels project (#321). */
  loadOpenIssues?: (token: string) => Promise<AlertIssue[]>;
  /** Files an issue (a reel request from the app). Missing = the API answers 503. */
  /** Moves an issue to a board column (done closes it). Missing = the task API answers 503. */
  moveTask?: (token: string, number: number, status: IssueStatus) => Promise<void>;
  createIssue?: (
    token: string,
    issue: { title: string; body: string; labels: string[] },
  ) => Promise<{ number: number }>;
  /**
   * Resolves the GitHub token for a request, or null when the visitor is not signed in.
   * Defaults to "no auth" (empty token) for tests and the local-only server, which supplies its own.
   */
  getToken?: (c: Context) => Promise<string | null>;
  now?: () => Date;
  /** How long a GitHub snapshot is reused. Keeps us far below API rate limits. */
  cacheMs?: number;
  logError?: (error: unknown) => void;
  /** Called when GitHub rejects the token, e.g. to drop the session cookie. */
  onTokenRejected?: (c: Context) => void;
  /** Cloudflare D1 for trip notes, links and the chosen course. Missing = the API answers 503. */
  db?: D1Like;
  /** Encrypts the signed-in token for the push cron (worker: sealSession). Missing = not stored. */
  seal?: (token: string) => Promise<string>;
  /** Downloads a release asset (follows GitHub's redirect). Injected in tests. */
  fetchAsset?: (url: string) => Promise<Response>;
}

/** Where GitHub release downloads are served from (download link → redirect). */
const GITHUB_ASSETS = [
  'https://github.com',
  'https://objects.githubusercontent.com',
  'https://release-assets.githubusercontent.com',
];

export function createApp({
  repo,
  loadSnapshot,
  loadReleases = async () => [],
  loadRequests = async () => [],
  loadOpenIssues = async () => [],
  createIssue,
  moveTask,
  getToken = async () => '',
  now = () => new Date(),
  cacheMs = 10_000,
  logError = (error) => console.error('[hq] failed to load GitHub data:', error),
  onTokenRejected = () => {},
  db,
  seal = async () => '',
  fetchAsset = (url) => fetch(url, { redirect: 'follow' }),
}: AppOptions) {
  // Only finished results are shared between requests. Never share a pending promise: on Workers a
  // promise started by one request can never settle in another once the first one ends (client
  // went away, app reloaded), which used to leave every later request on that instance stuck (#83).
  let cached: { at: number; overview: Overview } | null = null;

  async function build(token: string): Promise<Overview> {
    const snapshot = await loadSnapshot(token);
    const current = now();
    const issues = snapshot.issues.map(toIssue);
    const pullRequests = snapshot.pullRequests.map(toPullRequest);
    const projects = snapshot.projectFiles.map((file) => parseProjectCard(file.slug, file.text));
    return {
      repo,
      fetchedAt: current.toISOString(),
      stats: summarize(issues, pullRequests, current, snapshot.week),
      issues,
      categories: groupCategories(issues, projects, snapshot.closedByCategory),
      pullRequests,
      projects,
      doneTotal: snapshot.closedTotal,
      ...(snapshot.closedByCategory ? { categoryDone: snapshot.closedByCategory } : {}),
    };
  }

  async function getOverview(token: string): Promise<Overview> {
    if (cached && now().getTime() - cached.at < cacheMs) return cached.overview;
    const overview = await build(token);
    cached = { at: now().getTime(), overview };
    return overview;
  }

  // Reels change a few times a day; a longer reuse window is fine.
  type ReelsPayload = {
    reels: Reel[];
    requests: ReelRequest[];
    ops: ChannelOps | null;
    alerts: ReelAlert[];
  };
  /** The channel's daily numbers (#423); never fails the reels list. */
  async function loadOps(releases: RawRelease[]): Promise<ChannelOps | null> {
    const url = opsAssetUrl(releases);
    if (!url) return null;
    const json = async (u: string | null) => {
      if (!u) return null;
      try {
        const res = await fetchAsset(u);
        return res.ok ? ((await res.json()) as unknown) : null;
      } catch {
        return null;
      }
    };
    const [raw, strategy] = await Promise.all([json(url), json(strategyAssetUrl(releases))]);
    const ops = toChannelOps(raw);
    return ops ? withStrategy(ops, strategy) : null;
  }
  /** Never fails the reels list either. */
  const loadAlerts = (token: string) =>
    loadOpenIssues(token).then(reelAlerts, () => [] as ReelAlert[]);
  let reelsCache: { at: number; payload: ReelsPayload } | null = null;
  async function getReels(token: string): Promise<ReelsPayload> {
    if (reelsCache && now().getTime() - reelsCache.at < cacheMs * 3) return reelsCache.payload;
    const [releases, issues, alerts] = await Promise.all([
      loadReleases(token),
      loadRequests(token),
      loadAlerts(token),
    ]);
    const newest = <T extends { createdAt: string }>(x: T, y: T) =>
      y.createdAt.localeCompare(x.createdAt) || 0;
    const payload: ReelsPayload = {
      reels: releases
        .map(toReel)
        .filter((r): r is Reel => r !== null)
        .sort(newest),
      requests: issues
        .map(toRequest)
        .filter((r): r is ReelRequest => r !== null)
        .sort((x, y) => newest(x, y) || y.number - x.number),
      ops: await loadOps(releases),
      alerts,
    };
    reelsCache = { at: now().getTime(), payload };
    return payload;
  }

  const app = new Hono();
  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
        fontSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        imgSrc: [
          "'self'",
          'data:',
          'https://thumb.wikimedia.org',
          'https://upload.wikimedia.org',
          // Trip map (#163): keyless pale base map of 국토지리원 (GSI), labels are ours.
          'https://cyberjapandata.gsi.go.jp',
          // 국내 당일치기 (#1002): 지도 바탕과 가게가 네이버지도에 올린 사진.
          'https://tile.openstreetmap.org',
          'https://search.pstatic.net',
          ...GITHUB_ASSETS,
        ],
        // Reel videos: GitHub release downloads redirect to its asset hosts.
        mediaSrc: ["'self'", ...GITHUB_ASSETS],
        // Trip weather (#353) and the yen→won rate (#355): free, keyless, read-only GETs.
        connectSrc: ["'self'", 'https://api.open-meteo.com', 'https://api.frankfurter.dev'],
        manifestSrc: ["'self'"],
        workerSrc: ["'self'"],
        // Our own apps ("내 앱" viewer) and the trip map (keyless Google Maps embed). Nothing else.
        frameSrc: [
          'https://*.supersfel.workers.dev',
          'https://www.google.com',
          'https://maps.google.com',
          // 유튜브픽 가게 장면 (#568): 개인정보 보호 모드 도메인만.
          'https://www.youtube-nocookie.com',
        ],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
      referrerPolicy: 'no-referrer',
    }),
  );
  app.use('/api/*', async (c, next) => {
    await next();
    c.header('cache-control', 'no-store');
  });

  app.get('/api/overview', async (c) => {
    const token = await getToken(c);
    if (token === null) return c.json({ error: '로그인이 필요해요.' }, 401);
    try {
      return c.json(await getOverview(token));
    } catch (error) {
      if (error instanceof GitHubAuthError) {
        onTokenRejected(c);
        return c.json({ error: '다시 로그인해 주세요.' }, 401);
      }
      logError(error);
      return c.json({ error: 'GitHub 데이터를 불러오지 못했어요.' }, 502);
    }
  });

  app.get('/api/reels', async (c) => {
    const token = await getToken(c);
    if (token === null) return c.json({ error: '로그인이 필요해요.' }, 401);
    try {
      return c.json(await getReels(token));
    } catch (error) {
      if (error instanceof GitHubAuthError) {
        onTokenRejected(c);
        return c.json({ error: '다시 로그인해 주세요.' }, 401);
      }
      logError(error);
      return c.json({ error: '릴스를 불러오지 못했어요.' }, 502);
    }
  });

  // The phone's share sheet needs the video as a file, and GitHub downloads send no CORS headers,
  // so the signed-in app gets a same-origin copy. Only videos of our own listed reels (#319).
  app.get('/api/reels/video', async (c) => {
    const token = await getToken(c);
    if (token === null) return c.json({ error: '로그인이 필요해요.' }, 401);
    const tag = c.req.query('tag') ?? '';
    if (!isReelTag(tag)) return c.json({ error: '릴스가 아니에요.' }, 400);
    try {
      const reel = (await getReels(token)).reels.find((r) => r.tag === tag);
      if (!reel) return c.json({ error: '없는 릴스예요.' }, 404);
      const res = await fetchAsset(reel.video);
      if (!res.ok || !res.body) throw new Error(`asset ${res.status}`);
      const headers = new Headers({ 'content-type': 'video/mp4' });
      const length = res.headers.get('content-length');
      if (length) headers.set('content-length', length);
      return new Response(res.body, { status: 200, headers });
    } catch (error) {
      if (error instanceof GitHubAuthError) {
        onTokenRejected(c);
        return c.json({ error: '다시 로그인해 주세요.' }, 401);
      }
      logError(error);
      return c.json({ error: '영상을 받지 못했어요.' }, 502);
    }
  });

  app.post('/api/reels/requests', async (c) => {
    const token = await getToken(c);
    if (token === null) return c.json({ error: '로그인이 필요해요.' }, 401);
    // JSON only: a plain cross-site form can't send it, on top of the SameSite session cookie.
    if (!(c.req.header('content-type') ?? '').startsWith('application/json'))
      return c.json({ error: 'JSON으로 보내 주세요.' }, 415);
    const input = checkRequest(await c.req.json().catch(() => null));
    if (!input) return c.json({ error: '주제는 60자 이하, 형식은 정해진 것 중 하나예요.' }, 400);
    if (!createIssue) return c.json({ error: '지금은 요청을 받을 수 없어요.' }, 503);
    try {
      const created = await createIssue(token, requestIssue(input));
      reelsCache = null; // show the new request right away
      return c.json({ number: created.number }, 201);
    } catch (error) {
      if (error instanceof GitHubAuthError) {
        onTokenRejected(c);
        return c.json({ error: '다시 로그인해 주세요.' }, 401);
      }
      logError(error);
      return c.json({ error: '요청을 보내지 못했어요.' }, 502);
    }
  });

  /** Runs a GitHub write for the signed-in user with the usual 401/415/502 answers. */
  async function write(
    c: Context,
    work: (token: string, body: unknown) => Promise<Response>,
  ): Promise<Response> {
    const token = await getToken(c);
    if (token === null) return c.json({ error: '로그인이 필요해요.' }, 401);
    if (!(c.req.header('content-type') ?? '').startsWith('application/json'))
      return c.json({ error: 'JSON으로 보내 주세요.' }, 415);
    try {
      return await work(token, await c.req.json().catch(() => null));
    } catch (error) {
      if (error instanceof GitHubAuthError) {
        onTokenRejected(c);
        return c.json({ error: '다시 로그인해 주세요.' }, 401);
      }
      logError(error);
      return c.json({ error: 'GitHub에 반영하지 못했어요.' }, 502);
    }
  }

  // Dashboard to-dos (#11): add one, or move it between columns.
  app.post('/api/tasks', (c) =>
    write(c, async (token, body) => {
      const task = checkNewTask(body);
      if (!task) return c.json({ error: '할 일은 80자 이하 한 줄로 적어 주세요.' }, 400);
      if (!createIssue || !moveTask) return c.json({ error: '지금은 추가할 수 없어요.' }, 503);
      const { number } = await createIssue(token, newTaskIssue(task, now()));
      cached = null;
      // The issue exists even if the board move fails; it still shows as 할 일.
      await moveTask(token, number, 'todo').catch(logError);
      return c.json({ number }, 201);
    }),
  );

  app.patch('/api/tasks/:number', (c) =>
    write(c, async (token, body) => {
      const number = Number(c.req.param('number'));
      const status = checkStatus(body);
      if (!Number.isInteger(number) || number < 1 || !status)
        return c.json({ error: '번호와 상태(todo·in_progress·done)를 확인해 주세요.' }, 400);
      if (!moveTask) return c.json({ error: '지금은 바꿀 수 없어요.' }, 503);
      await moveTask(token, number, status);
      cached = null;
      return c.body(null, 204);
    }),
  );

  app.route('/api/trips', createTripRoutes({ db, getToken, now }));
  // Phone notifications need D1 (keys and subscriptions); the local server has none.
  if (db) app.route('/api/push', createPushRoutes({ db, getToken, seal, now }));

  // Must stay last among API routes: stops unknown /api paths from reaching the SPA fallback.
  app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

  return app;
}
