import { describe, expect, it, vi } from 'vitest';
import { sealSession } from './auth.ts';
import { createWorkerApp, type Env } from './worker.ts';

const env: Env = {
  ASSETS: {
    fetch: async () =>
      new Response('<!doctype html><title>hq</title>', {
        headers: { 'content-type': 'text/html' },
      }),
  },
  GITHUB_CLIENT_ID: 'cid',
  GITHUB_CLIENT_SECRET: 'csecret',
  SESSION_SECRET: 'a-very-long-session-secret-for-tests-0123456789',
  ALLOWED_LOGIN: 'supersfel',
  HQ_REPO: 'supersfel/mingdom',
};

const emptyRepo = {
  data: {
    repository: {
      open: { nodes: [] },
      closed: { nodes: [] },
      pullRequests: { nodes: [] },
      apps: null,
    },
  },
};

describe('worker', () => {
  it('blocks the API for visitors without a session', async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    const app = createWorkerApp(env, fetchImpl);
    const res = await app.request('https://hq.test/api/overview');
    expect(res.status).toBe(401);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("uses the signed-in user's own GitHub token", async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(emptyRepo)));
    const app = createWorkerApp(env, fetchImpl);
    const cookie = await sealSession(
      { token: 'gho_user', login: 'supersfel', exp: Date.now() + 60_000 },
      env.SESSION_SECRET,
    );

    const res = await app.request('https://hq.test/api/overview', {
      headers: { cookie: `hq_session=${cookie}` },
    });

    expect(res.status).toBe(200);
    const init = fetchImpl.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer gho_user');
  });

  it('serves the app shell from static assets with security headers', async () => {
    const app = createWorkerApp(env);
    const res = await app.request('https://hq.test/tasks');
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('<title>hq</title>');
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'");
  });

  it('mounts the GitHub login routes', async () => {
    const app = createWorkerApp(env);
    const res = await app.request('https://hq.test/auth/login');
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toContain('github.com/login/oauth/authorize');
  });

  it('ignores whitespace pasted around the OAuth client secret', async () => {
    const fetchImpl = vi.fn<typeof fetch>(async () => new Response('{}'));
    const app = createWorkerApp({ ...env, GITHUB_CLIENT_SECRET: '  csecret\n' }, fetchImpl);
    const login = await app.request('https://hq.test/auth/login');
    const state = new URL(login.headers.get('location') ?? '').searchParams.get('state');
    await app.request(`https://hq.test/auth/callback?code=c&state=${state}`, {
      headers: { cookie: `hq_oauth_state=${state}` },
    });
    const body = JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body)) as {
      client_secret: string;
    };
    expect(body.client_secret).toBe('csecret');
  });

  it('refuses to start without a strong session secret', () => {
    expect(() => createWorkerApp({ ...env, SESSION_SECRET: 'short' })).toThrow();
  });
});

describe('worker with an expired GitHub token', () => {
  it('asks to sign in again and drops the stale session', async () => {
    const fetchImpl = vi.fn<typeof fetch>(
      async () => new Response('Bad credentials', { status: 401 }),
    );
    const app = createWorkerApp(env, fetchImpl);
    const cookie = await sealSession(
      { token: 'gho_revoked', login: 'supersfel', exp: Date.now() + 60_000 },
      env.SESSION_SECRET,
    );

    const res = await app.request('https://hq.test/api/overview', {
      headers: { cookie: `hq_session=${cookie}` },
    });

    expect(res.status).toBe(401);
    expect(res.headers.get('set-cookie')).toMatch(/hq_session=;.*Max-Age=0/);
  });
});
