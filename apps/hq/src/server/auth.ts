import { Hono, type Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';

/**
 * GitHub OAuth login for the deployed dashboard.
 * Only one GitHub account is allowed in. The user's GitHub token lives inside an
 * AES-GCM encrypted, HttpOnly cookie, so the server stores no long-lived secret token.
 */

export interface Session {
  token: string;
  login: string;
  /** Expiry, ms since epoch. */
  exp: number;
}

export const SESSION_COOKIE = 'hq_session';

/** Signs the visitor out by dropping the session cookie. */
export function clearSession(c: Context): void {
  deleteCookie(c, SESSION_COOKIE, { httpOnly: true, secure: true, sameSite: 'Lax', path: '/' });
}
const STATE_COOKIE = 'hq_oauth_state';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const STATE_TTL_S = 10 * 60;
const SCOPES = 'public_repo project';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

const keyCache = new Map<string, Promise<CryptoKey>>();

function keyFor(secret: string): Promise<CryptoKey> {
  let key = keyCache.get(secret);
  if (!key) {
    key = crypto.subtle
      .digest('SHA-256', encoder.encode(secret))
      .then((raw) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']));
    keyCache.set(secret, key);
  }
  return key;
}

export async function sealSession(session: Session, secret: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = encoder.encode(JSON.stringify(session));
  const cipher = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(secret), data),
  );
  const out = new Uint8Array(iv.length + cipher.length);
  out.set(iv);
  out.set(cipher, iv.length);
  return toBase64Url(out);
}

export async function unsealSession(
  value: string,
  secret: string,
  now: Date = new Date(),
): Promise<Session | null> {
  try {
    const bytes = fromBase64Url(value);
    if (bytes.length < 13) return null;
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes.slice(0, 12) },
      await keyFor(secret),
      bytes.slice(12),
    );
    const session = JSON.parse(decoder.decode(plain)) as Session;
    if (typeof session.token !== 'string' || typeof session.login !== 'string') return null;
    return session.exp > now.getTime() ? session : null;
  } catch {
    return null; // tampered, wrong key, or malformed
  }
}

export async function sessionFromCookieHeader(
  header: string | undefined,
  secret: string,
  now?: Date,
): Promise<Session | null> {
  const match = header?.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  if (!match?.[1]) return null;
  return unsealSession(decodeURIComponent(match[1]), secret, now);
}

export interface AuthOptions {
  clientId: string;
  clientSecret: string;
  sessionSecret: string;
  allowedLogin: string;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  /** Receives a short failure reason (never tokens or secrets). */
  logError?: (message: string) => void;
}

/** GitHub error codes are short snake_case words; anything else is dropped. */
const safeCode = (value: unknown) =>
  typeof value === 'string' && /^[a-z_]{1,64}$/.test(value) ? value : 'no_token';

const page = (title: string, body: string) =>
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><body style="font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;text-align:center;color:#1b1f27"><div><h1 style="font-size:22px">${title}</h1><p style="color:#6e7787">${body}</p><p><a href="/" style="color:#3d7bff">처음으로</a></p></div>`;

export function createAuthRoutes({
  clientId,
  clientSecret,
  sessionSecret,
  allowedLogin,
  fetchImpl = fetch,
  now = () => new Date(),
  logError = (message) => console.error(message),
}: AuthOptions) {
  const auth = new Hono();
  const cookieBase = { httpOnly: true, secure: true, sameSite: 'Lax' } as const;

  auth.get('/login', (c) => {
    const state = toBase64Url(crypto.getRandomValues(new Uint8Array(24)));
    setCookie(c, STATE_COOKIE, state, { ...cookieBase, path: '/auth', maxAge: STATE_TTL_S });
    const url = new URL('https://github.com/login/oauth/authorize');
    url.searchParams.set('client_id', clientId);
    url.searchParams.set('scope', SCOPES);
    url.searchParams.set('state', state);
    url.searchParams.set('allow_signup', 'false');
    return c.redirect(url.toString(), 302);
  });

  auth.get('/callback', async (c) => {
    const expected = getCookie(c, STATE_COOKIE);
    const state = c.req.query('state');
    const code = c.req.query('code');
    deleteCookie(c, STATE_COOKIE, { ...cookieBase, path: '/auth' });
    if (!expected || !state || !code || state !== expected) {
      return c.html(page('로그인을 다시 시도해 주세요', '요청이 만료됐거나 올바르지 않아요.'), 400);
    }

    try {
      const tokenRes = await fetchImpl('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: JSON.stringify({ client_id: clientId, client_secret: clientSecret, code }),
      });
      const tokenJson = (await tokenRes.json().catch(() => ({}))) as {
        access_token?: string;
        error?: string;
      };
      if (!tokenRes.ok || !tokenJson.access_token) {
        throw new Error(`token exchange ${tokenRes.status} ${safeCode(tokenJson.error)}`);
      }
      const token = tokenJson.access_token;

      const userRes = await fetchImpl('https://api.github.com/user', {
        headers: { authorization: `Bearer ${token}`, 'user-agent': 'mingdom-hq' },
      });
      const user = (await userRes.json().catch(() => ({}))) as { login?: string };
      if (!userRes.ok || !user.login) throw new Error(`user ${userRes.status}`);

      if (user.login.toLowerCase() !== allowedLogin.toLowerCase()) {
        return c.html(
          page('접근할 수 없는 계정이에요', '이 대시보드는 주인 계정만 볼 수 있어요.'),
          403,
        );
      }

      const sealed = await sealSession(
        { token, login: user.login, exp: now().getTime() + SESSION_TTL_MS },
        sessionSecret,
      );
      setCookie(c, SESSION_COOKIE, sealed, {
        ...cookieBase,
        path: '/',
        maxAge: SESSION_TTL_MS / 1000,
      });
      return c.redirect('/', 302);
    } catch (err) {
      logError(`auth callback failed: ${err instanceof Error ? err.message : 'unknown'}`);
      return c.html(page('GitHub 로그인에 실패했어요', '잠시 후 다시 시도해 주세요.'), 502);
    }
  });

  auth.post('/logout', (c) => {
    clearSession(c);
    return c.body(null, 204);
  });

  return auth;
}
