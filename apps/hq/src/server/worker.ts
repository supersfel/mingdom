// Cloudflare Workers entry: serves the built SPA (static assets) plus the API,
// protected by GitHub login. Local development keeps using node.ts.
import type { Hono } from 'hono';
import { createApp } from './app.ts';
import {
  clearSession,
  createAuthRoutes,
  sealSession,
  sessionFromCookieHeader,
  unsealSession,
} from './auth.ts';
import { runNotify } from './push.ts';
import {
  createIssue,
  fetchReelRequests,
  fetchOpenIssues,
  fetchReleases,
  fetchRepoSnapshot,
  moveTask,
  type ClosedMemo,
} from './github.ts';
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
const PUSH_TOKEN_MS = 30 * 86_400_000;

export function createWorkerApp(env: Env, fetchImpl: typeof fetch = fetch): Hono {
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < MIN_SECRET_LENGTH) {
    throw new Error('SESSION_SECRET is missing or too short');
  }

  // Older closed issues are counted by area once, then again only when the total changes (#642).
  const closedMemo: ClosedMemo = {};
  const app = createApp({
    repo: env.HQ_REPO,
    getToken: async (c) =>
      (await sessionFromCookieHeader(c.req.header('cookie'), env.SESSION_SECRET))?.token ?? null,
    loadSnapshot: (token) => fetchRepoSnapshot({ token, repo: env.HQ_REPO, fetchImpl, closedMemo }),
    loadReleases: (token) => fetchReleases({ token, repo: env.HQ_REPO, fetchImpl }),
    loadRequests: (token) => fetchReelRequests({ token, repo: env.HQ_REPO, fetchImpl }),
    loadOpenIssues: (token) => fetchOpenIssues({ token, repo: env.HQ_REPO, fetchImpl }),
    createIssue: (token, issue) => createIssue({ token, repo: env.HQ_REPO, fetchImpl }, issue),
    moveTask: (token, number, status) =>
      moveTask({ token, repo: env.HQ_REPO, fetchImpl }, number, status),
    onTokenRejected: clearSession,
    ...(env.DB ? { db: env.DB } : {}),
    // Kept for the push cron; same encryption as the session cookie, 30 days, renewed when the app
    // re-subscribes on open.
    seal: (token) =>
      sealSession(
        { token, login: env.ALLOWED_LOGIN, exp: Date.now() + PUSH_TOKEN_MS },
        env.SESSION_SECRET,
      ),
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

/** Cron (wrangler.jsonc triggers): news since the last tick → phone notifications. */
export async function scheduled(env: Env, fetchImpl: typeof fetch = fetch) {
  if (!env.DB) return;
  await runNotify({
    db: env.DB,
    repo: env.HQ_REPO,
    unseal: async (s) => (await unsealSession(s, env.SESSION_SECRET))?.token ?? null,
    fetchImpl,
  });
}

export default {
  fetch(request: Request, env: Env): Response | Promise<Response> {
    app ??= createWorkerApp(env);
    return app.fetch(request, env);
  },
  scheduled(_event: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    ctx.waitUntil(scheduled(env));
  },
};
