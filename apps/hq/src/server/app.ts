import { Hono } from 'hono';
import { secureHeaders } from 'hono/secure-headers';
import { summarize, toIssue, toPullRequest } from '../shared/issues.ts';
import { parseProjectCard } from '../shared/project-card.ts';
import type { Overview } from '../shared/types.ts';
import type { RepoSnapshot } from './github.ts';

export interface AppOptions {
  repo: string;
  loadSnapshot: () => Promise<RepoSnapshot>;
  now?: () => Date;
  /** How long a GitHub snapshot is reused. Keeps us far below API rate limits. */
  cacheMs?: number;
  logError?: (error: unknown) => void;
}

export function createApp({
  repo,
  loadSnapshot,
  now = () => new Date(),
  cacheMs = 30_000,
  logError = (error) => console.error('[hq] failed to load GitHub data:', error),
}: AppOptions) {
  let cached: { at: number; overview: Overview } | null = null;
  let inFlight: Promise<Overview> | null = null;

  async function build(): Promise<Overview> {
    const snapshot = await loadSnapshot();
    const current = now();
    const issues = snapshot.issues.map(toIssue);
    const pullRequests = snapshot.pullRequests.map(toPullRequest);
    return {
      repo,
      fetchedAt: current.toISOString(),
      stats: summarize(issues, pullRequests, current),
      issues,
      pullRequests,
      projects: snapshot.projectFiles.map((file) => parseProjectCard(file.slug, file.text)),
    };
  }

  async function getOverview(): Promise<Overview> {
    if (cached && now().getTime() - cached.at < cacheMs) return cached.overview;
    // Concurrent requests share one GitHub call instead of stampeding the API.
    inFlight ??= build()
      .then((overview) => {
        cached = { at: now().getTime(), overview };
        return overview;
      })
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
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
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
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
    try {
      return c.json(await getOverview());
    } catch (error) {
      logError(error);
      return c.json({ error: 'GitHub 데이터를 불러오지 못했어요.' }, 502);
    }
  });

  // Must stay last among API routes: stops unknown /api paths from reaching the SPA fallback.
  app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404));

  return app;
}
