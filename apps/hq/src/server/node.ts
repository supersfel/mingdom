import { execFile } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { promisify } from 'node:util';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createApp } from './app.ts';
import {
  createIssue,
  fetchReelRequests,
  fetchOpenIssues,
  fetchReleases,
  fetchRepoSnapshot,
  moveTask,
  type ClosedMemo,
} from './github.ts';
import { fakeD1 } from './sqlite-d1.ts';

const run = promisify(execFile);

const REPO = process.env.HQ_REPO ?? 'supersfel/mingdom';
const HOST = process.env.HQ_HOST ?? '127.0.0.1'; // local only unless explicitly opened up
const PORT = Number(process.env.HQ_API_PORT ?? process.env.PORT ?? 8787);
const DIST = 'dist';
// Trip notes, picks and spending on this PC (production uses D1). Gitignored.
mkdirSync('.local', { recursive: true });
const db = fakeD1(process.env.HQ_DB ?? '.local/hq.sqlite');

let tokenPromise: Promise<string> | null = null;

/** Uses GITHUB_TOKEN if set, otherwise the token of the local `gh` login. Never sent to the browser. */
function getToken(): Promise<string> {
  if (process.env.GITHUB_TOKEN) return Promise.resolve(process.env.GITHUB_TOKEN);
  tokenPromise ??= run('gh', ['auth', 'token'], { windowsHide: true })
    .then(({ stdout }) => stdout.trim())
    .catch((error: unknown) => {
      tokenPromise = null;
      throw new Error('No GitHub token: set GITHUB_TOKEN or run `gh auth login`', { cause: error });
    });
  return tokenPromise;
}

// Older closed issues are counted by area once, then again only when the total changes (#642).
const closedMemo: ClosedMemo = {};
const app = createApp({
  repo: REPO,
  // Local-only server: always acts as the `gh` user logged in on this PC.
  getToken,
  loadSnapshot: (token) => fetchRepoSnapshot({ token, repo: REPO, closedMemo }),
  loadReleases: (token) => fetchReleases({ token, repo: REPO }),
  loadRequests: (token) => fetchReelRequests({ token, repo: REPO }),
  loadOpenIssues: (token) => fetchOpenIssues({ token, repo: REPO }),
  createIssue: (token, issue) => createIssue({ token, repo: REPO }, issue),
  moveTask: (token, number, status) => moveTask({ token, repo: REPO }, number, status),
  db,
});

if (existsSync(DIST)) {
  app.use('/*', serveStatic({ root: DIST }));
  app.get('*', serveStatic({ path: `${DIST}/index.html` }));
}

serve({ fetch: app.fetch, hostname: HOST, port: PORT }, (info) => {
  console.log(`[hq] http://${HOST}:${info.port} (repo ${REPO})`);
});
