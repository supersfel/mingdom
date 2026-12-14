import { Hono, type Context } from 'hono';
import { userAsks } from '../shared/work.ts';
import type { D1Like } from './trip-data.ts';
import {
  createVapidKeys,
  sendPush,
  type PushMessage,
  type PushSubscriptionKeys,
  type VapidKeys,
} from './webpush.ts';

/**
 * Phone notifications (#262 new reels, #12 finished work). The browser subscribes through
 * /api/push; a Worker cron (every 5 min) looks at GitHub for news since the last look and pushes it.
 * Keys are made by the worker itself and kept in D1, so there is no extra secret to set up.
 */

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS push_state (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS push_subs (
    endpoint TEXT PRIMARY KEY,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    sealed TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  )`,
];

async function ready(db: D1Like) {
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
}

async function getState(db: D1Like, key: string): Promise<string | null> {
  const row = await db
    .prepare('SELECT value FROM push_state WHERE key = ?')
    .bind(key)
    .first<{ value: string }>();
  return row?.value ?? null;
}

const setState = (db: D1Like, key: string, value: string) =>
  db
    .prepare(
      'INSERT INTO push_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    )
    .bind(key, value)
    .run();

/** Our VAPID keys, made on first use. INSERT OR IGNORE + read back keeps one key under races. */
export async function vapidKeys(db: D1Like): Promise<VapidKeys> {
  await ready(db);
  const saved = await getState(db, 'vapid');
  if (saved) return JSON.parse(saved) as VapidKeys;
  await db
    .prepare('INSERT OR IGNORE INTO push_state (key, value) VALUES (?, ?)')
    .bind('vapid', JSON.stringify(await createVapidKeys()))
    .run();
  return JSON.parse((await getState(db, 'vapid'))!) as VapidKeys;
}

/** Push services browsers use (Chrome/Samsung, Firefox, Safari, Edge). Nothing else is called. */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^([\w-]+\.)*push\.apple\.com$/,
  /^([\w-]+\.)*notify\.windows\.com$/,
];
const B64URL = /^[\w-]+$/;

export function checkSubscription(x: unknown): PushSubscriptionKeys | null {
  if (typeof x !== 'object' || x === null) return null;
  const { endpoint, keys } = x as {
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
  };
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return null;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !PUSH_HOSTS.some((h) => h.test(url.hostname))) return null;
  const p256dh = keys?.p256dh;
  const auth = keys?.auth;
  // 65-byte point and 16-byte secret in base64url.
  if (typeof p256dh !== 'string' || p256dh.length !== 87 || !B64URL.test(p256dh)) return null;
  if (typeof auth !== 'string' || auth.length !== 22 || !B64URL.test(auth)) return null;
  return { endpoint, p256dh, auth };
}

export function createPushRoutes({
  db,
  getToken,
  seal,
  now = () => new Date(),
}: {
  db: D1Like;
  getToken: (c: Context) => Promise<string | null>;
  /** Keeps the signed-in token encrypted so the cron can read GitHub as the user. */
  seal: (token: string) => Promise<string>;
  now?: () => Date;
}): Hono {
  const routes = new Hono();
  routes.get('/key', async (c) => c.json({ publicKey: (await vapidKeys(db)).publicKey }));

  routes.on(['POST', 'DELETE'], '/subscription', async (c) => {
    const token = await getToken(c);
    if (token === null) return c.json({ error: 'unauthorized' }, 401);
    if (!c.req.header('content-type')?.startsWith('application/json'))
      return c.json({ error: 'json only' }, 415);
    const body: unknown = await c.req.json().catch(() => null);
    await ready(db);
    if (c.req.method === 'DELETE') {
      const endpoint = (body as { endpoint?: unknown } | null)?.endpoint;
      if (typeof endpoint !== 'string') return c.json({ error: 'endpoint' }, 400);
      await db.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(endpoint).run();
      return c.body(null, 204);
    }
    const sub = checkSubscription(body);
    if (!sub) return c.json({ error: 'bad subscription' }, 400);
    await db
      .prepare(
        `INSERT INTO push_subs (endpoint, p256dh, auth, sealed, created_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth,
           sealed = excluded.sealed`,
      )
      .bind(sub.endpoint, sub.p256dh, sub.auth, token ? await seal(token) : '', now().toISOString())
      .run();
    return c.body(null, 204);
  });
  return routes;
}

/* ───────────── News ───────────── */

export interface NewsRelease {
  tag_name: string;
  name: string | null;
  created_at: string;
}
export interface NewsIssue {
  number: number;
  title: string;
  closed_at: string | null;
  state_reason: string | null;
  labels: { name: string }[];
  pull_request?: unknown;
}

const BODY_MAX = 100;
/** Labels whose closing is not news: reel requests are told by their reel, the rest are housekeeping. */
const QUIET_LABELS = ['watchdog', 'needs:user'];

/** "feat(hq)!: 확인할 일 정리 (#448)" → "확인할 일 정리": the phone gets plain words (#463). */
export function plainTitle(title: string): string {
  return title
    .replace(/^[a-z]+(\([^)]*\))?!?:\s*/i, '')
    .replace(/\s*\(#\d+\)/g, '')
    .trim();
}

function joinShort(items: string[]): string {
  const text = items.join(' · ');
  const chars = [...text];
  return chars.length <= BODY_MAX ? text : chars.slice(0, BODY_MAX - 1).join('') + '…';
}

/** Night in Korea (23:00-08:00): news waits for the morning, alerts still go (#463). */
export function isQuiet(at: Date): boolean {
  const h = (at.getUTCHours() + 9) % 24;
  return h >= 23 || h < 8;
}

/**
 * What happened after `since`, at most two messages (#463): new reels (one each, or one for many)
 * and finished work as one message. A reel request is told by its reel.
 */
export function newsSince(
  releases: NewsRelease[],
  issues: NewsIssue[],
  since: string,
): PushMessage[] {
  const t = Date.parse(since);
  const reels = releases
    .filter((r) => r.tag_name.startsWith('reels/') && Date.parse(r.created_at) > t)
    .map((r) => r.name ?? '');
  const done = issues
    .filter(
      (i) =>
        !i.pull_request &&
        i.state_reason === 'completed' &&
        i.closed_at !== null &&
        Date.parse(i.closed_at) > t &&
        !i.labels.some((l) => l.name.startsWith('reels:') || QUIET_LABELS.includes(l.name)),
    )
    .map((i) => plainTitle(i.title));
  const out: PushMessage[] = [];
  if (reels.length === 1 || reels.length === 2)
    for (const r of reels)
      out.push({ title: '새 릴스가 나왔어요 🎬', body: r, url: '/#projects/reels' });
  else if (reels.length > 2)
    out.push({
      title: `새 릴스 ${reels.length}개가 나왔어요 🎬`,
      body: joinShort(reels),
      url: '/#projects/reels',
    });
  if (done.length)
    out.push({
      title: done.length === 1 ? '끝났어요 ✅' : `끝났어요 ✅ ${done.length}개`,
      body: joinShort(done),
      url: '/',
    });
  return out;
}

/* ───────────── Alerts (#428) ───────────── */

export interface AlertIssue {
  number: number;
  title: string;
  body?: string | null;
  labels: { name: string }[];
  pull_request?: unknown;
}

const BLOCKED_LABEL = 'blocked';

/**
 * Things only the user can unblock, told at once: new "- [ ]" items of the ask list (#325) and
 * issues newly labelled blocked. `seen` is what was there last time; null = first look, which
 * only remembers (no flood).
 */
export function alertsFor(
  open: AlertIssue[],
  seen: string[] | null,
): { messages: PushMessage[]; seen: string[] } {
  const asks: PushMessage[] = [];
  const blocks: PushMessage[] = [];
  const now: string[] = [];
  const before = new Set(seen ?? []);
  for (const i of open) {
    if (i.pull_request) continue;
    const names = i.labels.map((l) => l.name);
    for (const a of userAsks(i.body ?? undefined, names)) {
      now.push(`ask:${a}`);
      if (!before.has(`ask:${a}`)) asks.push({ title: '확인해 주세요 🙋', body: a, url: '/' });
    }
    if (names.includes(BLOCKED_LABEL)) {
      now.push(`blocked:${i.number}`);
      if (!before.has(`blocked:${i.number}`))
        blocks.push({ title: '막혔어요 ⛔', body: `#${i.number} ${i.title}`, url: '/' });
    }
  }
  return { messages: seen === null ? [] : [...asks, ...blocks], seen: now };
}

/* ───────────── Cron ───────────── */

interface SubRow {
  endpoint: string;
  p256dh: string;
  auth: string;
  sealed: string;
}

/** One cron tick: news since the last tick → every subscribed phone. */
export async function runNotify({
  db,
  repo,
  unseal,
  fetchImpl = fetch,
  now = () => new Date(),
}: {
  db: D1Like;
  repo: string;
  unseal: (sealed: string) => Promise<string | null>;
  fetchImpl?: typeof fetch;
  now?: () => Date;
}): Promise<{ sent: number; gone: number }> {
  await ready(db);
  const started = now().toISOString();
  const since = await getState(db, 'since');
  if (!since) {
    // First tick: start from now, so an old backlog never floods the phone.
    await setState(db, 'since', started);
    return { sent: 0, gone: 0 };
  }
  const subs = (await db.prepare('SELECT * FROM push_subs').all<SubRow>()).results;
  if (subs.length === 0) {
    await setState(db, 'since', started);
    return { sent: 0, gone: 0 };
  }

  // Read GitHub as the user when a saved sign-in is still valid (higher limits), else anonymously
  // (the repo is public).
  let token: string | null = null;
  for (const s of subs) if (!token && s.sealed) token = await unseal(s.sealed);
  const headers: Record<string, string> = {
    accept: 'application/vnd.github+json',
    'user-agent': 'mingdom-hq',
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  };
  const get = async <T>(path: string): Promise<T> => {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/${path}`, {
      headers,
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`GitHub API ${res.status}`);
    return (await res.json()) as T;
  };
  // A failed read leaves `since` alone, so the next tick catches up.
  const [releases, issues, open] = await Promise.all([
    get<NewsRelease[]>('releases?per_page=10'),
    get<NewsIssue[]>(`issues?state=closed&per_page=50&since=${encodeURIComponent(since)}`),
    get<AlertIssue[]>('issues?state=open&per_page=100'),
  ]);
  const saved = await getState(db, 'alerts');
  const alerts = alertsFor(open, saved ? (JSON.parse(saved) as string[]) : null);
  // Blockers first: they are what the user has to act on. At night news waits (since stays put).
  const quiet = isQuiet(now());
  const news = [...alerts.messages, ...(quiet ? [] : newsSince(releases, issues, since))];

  let sent = 0;
  let gone = 0;
  if (news.length) {
    const keys = await vapidKeys(db);
    for (const s of subs) {
      for (const m of news) {
        const r = await sendPush(s, m, keys, fetchImpl).catch(() => 'failed' as const);
        if (r === 'gone') {
          gone += 1;
          await db.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(s.endpoint).run();
          break;
        }
        if (r === 'sent') sent += 1;
      }
    }
  }
  await setState(db, 'alerts', JSON.stringify(alerts.seen));
  if (!quiet) await setState(db, 'since', started);
  return { sent, gone };
}
