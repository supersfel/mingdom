import { describe, expect, it, vi } from 'vitest';
import { Hono } from 'hono';
import { createAuthRoutes, sealSession, unsealSession, type Session } from './auth.ts';

const SECRET = 'test-session-secret-0123456789abcdef';
const NOW = new Date('2026-12-02T12:00:00Z');
const session: Session = { token: 'gho_abc', login: 'supersfel', exp: NOW.getTime() + 60_000 };

describe('session cookie sealing', () => {
  it('round-trips a session', async () => {
    const sealed = await sealSession(session, SECRET);
    expect(sealed).not.toContain('gho_abc');
    expect(await unsealSession(sealed, SECRET, NOW)).toEqual(session);
  });

  it('rejects tampered values', async () => {
    const sealed = await sealSession(session, SECRET);
    const flipped = sealed.slice(0, -2) + (sealed.endsWith('A') ? 'BB' : 'AA');
    expect(await unsealSession(flipped, SECRET, NOW)).toBeNull();
    expect(await unsealSession('garbage', SECRET, NOW)).toBeNull();
  });

  it('rejects a different secret', async () => {
    const sealed = await sealSession(session, SECRET);
    expect(await unsealSession(sealed, 'another-secret-0123456789abcdefgh', NOW)).toBeNull();
  });

  it('rejects expired sessions', async () => {
    const sealed = await sealSession({ ...session, exp: NOW.getTime() - 1 }, SECRET);
    expect(await unsealSession(sealed, SECRET, NOW)).toBeNull();
  });
});

function setup(fetchImpl = vi.fn<typeof fetch>()) {
  const app = new Hono();
  app.route(
    '/auth',
    createAuthRoutes({
      clientId: 'cid',
      clientSecret: 'csecret',
      sessionSecret: SECRET,
      allowedLogin: 'supersfel',
      fetchImpl,
      now: () => NOW,
    }),
  );
  return { app, fetchImpl };
}

function cookiesOf(res: Response): string[] {
  return res.headers.getSetCookie();
}

async function startLogin(app: Hono) {
  const res = await app.request('https://hq.test/auth/login');
  const location = new URL(res.headers.get('location') ?? '');
  const stateCookie = cookiesOf(res)
    .find((c) => c.startsWith('hq_oauth_state='))
    ?.split(';')[0];
  return { res, location, stateCookie, state: location.searchParams.get('state') };
}

function githubFetch(login: string, opts: { tokenStatus?: number } = {}) {
  return vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    if (url === 'https://github.com/login/oauth/access_token') {
      return new Response(JSON.stringify({ access_token: 'gho_new' }), {
        status: opts.tokenStatus ?? 200,
      });
    }
    if (url === 'https://api.github.com/user') {
      return new Response(JSON.stringify({ login }), { status: 200 });
    }
    return new Response('not found', { status: 404 });
  });
}

describe('GET /auth/login', () => {
  it('redirects to GitHub with a random state stored in a short-lived cookie', async () => {
    const { app } = setup();
    const { res, location, stateCookie, state } = await startLogin(app);

    expect(res.status).toBe(302);
    expect(location.origin + location.pathname).toBe('https://github.com/login/oauth/authorize');
    expect(location.searchParams.get('client_id')).toBe('cid');
    expect(location.searchParams.get('scope')).toBe('public_repo project');
    expect(state).toMatch(/^[A-Za-z0-9_-]{20,}$/);
    expect(stateCookie).toBe(`hq_oauth_state=${state}`);

    const raw = cookiesOf(res).join('\n');
    expect(raw).toContain('HttpOnly');
    expect(raw).toContain('Secure');
  });
});

describe('GET /auth/callback', () => {
  it('signs in the allowed account and sets a secure session cookie', async () => {
    const { app } = setup(githubFetch('supersfel'));
    const { state, stateCookie } = await startLogin(app);

    const res = await app.request(`https://hq.test/auth/callback?code=c0de&state=${state}`, {
      headers: { cookie: stateCookie ?? '' },
    });

    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('/');
    const sessionCookie = cookiesOf(res).find((c) => c.startsWith('hq_session='));
    expect(sessionCookie).toBeDefined();
    expect(sessionCookie).toContain('HttpOnly');
    expect(sessionCookie).toContain('Secure');
    expect(sessionCookie).toContain('SameSite=Lax');
    expect(sessionCookie).not.toContain('gho_new');

    const value = sessionCookie?.split(';')[0]?.split('=')[1] ?? '';
    expect(await unsealSession(decodeURIComponent(value), SECRET, NOW)).toMatchObject({
      token: 'gho_new',
      login: 'supersfel',
    });
  });

  it('refuses any other GitHub account', async () => {
    const { app } = setup(githubFetch('someone-else'));
    const { state, stateCookie } = await startLogin(app);
    const res = await app.request(`https://hq.test/auth/callback?code=c0de&state=${state}`, {
      headers: { cookie: stateCookie ?? '' },
    });

    expect(res.status).toBe(403);
    expect(
      cookiesOf(res).some((c) => c.startsWith('hq_session=') && !c.includes('Max-Age=0')),
    ).toBe(false);
  });

  it('rejects a state that does not match the cookie (CSRF)', async () => {
    const fetchImpl = githubFetch('supersfel');
    const { app } = setup(fetchImpl);
    const { stateCookie } = await startLogin(app);
    const res = await app.request('https://hq.test/auth/callback?code=c0de&state=forged', {
      headers: { cookie: stateCookie ?? '' },
    });

    expect(res.status).toBe(400);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('fails cleanly when GitHub refuses the code', async () => {
    const { app } = setup(githubFetch('supersfel', { tokenStatus: 500 }));
    const { state, stateCookie } = await startLogin(app);
    const res = await app.request(`https://hq.test/auth/callback?code=c0de&state=${state}`, {
      headers: { cookie: stateCookie ?? '' },
    });
    expect(res.status).toBe(502);
  });

  it("logs GitHub's error code without leaking secrets", async () => {
    const logError = vi.fn();
    const fetchImpl = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ error: 'incorrect_client_credentials' }), { status: 200 }),
    );
    const app = new Hono();
    app.route(
      '/auth',
      createAuthRoutes({
        clientId: 'cid',
        clientSecret: 'csecret',
        sessionSecret: SECRET,
        allowedLogin: 'supersfel',
        fetchImpl,
        now: () => NOW,
        logError,
      }),
    );
    const { state, stateCookie } = await startLogin(app);
    const res = await app.request(`https://hq.test/auth/callback?code=c0de&state=${state}`, {
      headers: { cookie: stateCookie ?? '' },
    });

    expect(res.status).toBe(502);
    const logged = logError.mock.calls.flat().map(String).join(' ');
    expect(logged).toContain('incorrect_client_credentials');
    expect(logged).not.toContain('csecret');
    expect(logged).not.toContain('c0de');
  });
});

describe('POST /auth/logout', () => {
  it('clears the session cookie', async () => {
    const { app } = setup();
    const res = await app.request('https://hq.test/auth/logout', { method: 'POST' });
    expect(res.status).toBe(204);
    expect(cookiesOf(res).find((c) => c.startsWith('hq_session='))).toContain('Max-Age=0');
  });
});
