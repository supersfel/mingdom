// Cloudflare Workers entry: serves the built SPA (static assets) plus the API,
// protected by GitHub login. Local development keeps using node.ts.
import type { Hono } from 'hono';
import { createApp } from './app.ts';
import { clearSession, createAuthRoutes, sessionFromCookieHeader } from './auth.ts';
import { createIssue, fetchReelRequests, fetchReleases, fetchRepoSnapshot } from './github.ts';
import type { D1Like } from './trip-data.ts';

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  SESSION_SECRET: string;
  ALLOWED_LOGIN: string;
  HQ_REPO: string;
  /** Cloudflare D1 (trip notes, links, course). Created on first deploy; see wrangler.jsonc. */
  DB?: D1Like;
}

const MIN_SECRET_LENGTH = 32;

export function createWorkerApp(env: Env, fetchImpl: typeof fetch = fetch): Hono {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < MIN_SECRET_LENGTH) {
    throw new Error('SESSION_SECRET is missing or too short');
  }

  const app = createApp({
    repo: env.HQ_REPO,
    getToken: async (c) =>
      (await sessionFromCookieHeader(c.req.header('cookie'), env.SESSION_SECRET))?.token ?? null,
    loadSnapshot: (token) => fetchRepoSnapshot({ token, repo: env.HQ_REPO, fetchImpl }),
    loadReleases: (token) => fetchReleases({ token, repo: env.HQ_REPO, fetchImpl }),
    loadRequests: (token) => fetchReelRequests({ token, repo: env.HQ_REPO, fetchImpl }),
    createIssue: (token, issue) => createIssue({ token, repo: env.HQ_REPO, fetchImpl }, issue),
    onTokenRejected: clearSession,
    ...(env.DB ? { db: env.DB } : {}),
  });

  app.route(
    '/auth',
    createAuthRoutes({
      // Values pasted into the dashboard often carry stray whitespace.
      clientId: env.GITHUB_CLIENT_ID.trim(),
      clientSecret: (env.GITHUB_CLIENT_SECRET ?? '').trim(),
      sessionSecret: env.SESSION_SECRET,
      allowedLogin: env.ALLOWED_LOGIN,
      fetchImpl,
    }),
  );

  // Everything else is the SPA. Re-wrap so security headers can be added to the asset response.
  app.get('*', async (c) => {
    const asset = await env.ASSETS.fetch(c.req.raw);
    return new Response(asset.body, asset);
  });

  return app;
}

let app: Hono | null = null;

export default {
  fetch(request: Request, env: Env): Response | Promise<Response> {
    app ??= createWorkerApp(env);
    return app.fetch(request, env);
  },
};
