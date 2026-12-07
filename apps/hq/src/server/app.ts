import { Hono, type Context } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { summarize, toIssue, toPullRequest } from '../shared/issues.ts';
import { groupCategories } from '../shared/work.ts';
import { parseProjectCard } from '../shared/project-card.ts';
import { toReel, type RawRelease, type Reel } from '../shared/reels.ts';
import type { Overview } from '../shared/types.ts';
import { GitHubAuthError, type RepoSnapshot } from './github.ts';
import { createTripRoutes, type D1Like } from './trip-data.ts';

export interface AppOptions {
  repo: string;
  loadSnapshot: (token: string) => Promise<RepoSnapshot>;
  /** GitHub releases, where apps/reels uploads finished reels. Missing = empty list. */
  loadReleases?: (token: string) => Promise<RawRelease[]>;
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
  getToken = async () => '',
  now = () => new Date(),
  cacheMs = 10_000,
  logError = (error) => console.error('[hq] failed to load GitHub data:', error),
  onTokenRejected = () => {},
  db,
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
      stats: summarize(issues, pullRequests, current),
      issues,
      categories: groupCategories(issues, projects),
      pullRequests,
      projects,
    };
  }

  async function getOverview(token: string): Promise<Overview> {
    if (cached && now().getTime() - cached.at < cacheMs) return cached.overview;
    const overview = await build(token);
    cached = { at: now().getTime(), overview };
    return overview;
  }

  // Reels change a few times a day; a longer reuse window is fine.
  let reelsCache: { at: number; reels: Reel[] } | null = null;
  async function getReels(token: string): Promise<Reel[]> {
    if (reelsCache && now().getTime() - reelsCache.at < cacheMs * 3) return reelsCache.reels;
    const reels = (await loadReleases(token))
      .map(toReel)
      .filter((r): r is Reel => r !== null)
      .sort((x, y) => y.createdAt.localeCompare(x.createdAt));
    reelsCache = { at: now().getTime(), reels };
    return reels;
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
          ...GITHUB_ASSETS,
        ],
        // Reel videos: GitHub release downloads redirect to its asset hosts.
        mediaSrc: ["'self'", ...GITHUB_ASSETS],
        connectSrc: ["'self'"],
        manifestSrc: ["'self'"],
        workerSrc: ["'self'"],
        // Our own apps ("내 앱" viewer) and the trip map (keyless Google Maps embed). Nothing else.
        frameSrc: [
          'https://*.supersfel.workers.dev',
          'https://www.google.com',
          'https://maps.google.com',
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
      return c.json({ reels: await getReels(token) });
    } catch (error) {
      if (error instanceof GitHubAuthError) {
        onTokenRejected(c);
        return c.json({ error: '다시 로그인해 주세요.' }, 401);
      }
      logError(error);
      return c.json({ error: '릴스를 불러오지 못했어요.' }, 502);
    }
  });

  app.route('/api/trips', createTripRoutes({ db, getToken, now }));

  // Must stay last among API routes: stops unknown /api paths from reaching the SPA fallback.
  app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

  return app;
}
