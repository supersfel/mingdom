import { Hono, type Context, type MiddlewareHandler } from 'hono';

/** The small slice of Cloudflare D1 we use (so tests can plug in node:sqlite). */
export interface D1Stmt {
  bind(...values: unknown[]): D1Stmt;
  all<T>(): Promise<{ results: T[] }>;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
}
export interface D1Like {
  prepare(sql: string): D1Stmt;
  batch(statements: D1Stmt[]): Promise<unknown>;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS trip_entries (
    id TEXT PRIMARY KEY,
    trip_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    scope TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    url TEXT NOT NULL DEFAULT '',
    time TEXT NOT NULL DEFAULT '',
    rating INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  )`,
  'CREATE INDEX IF NOT EXISTS trip_entries_trip ON trip_entries (trip_id)',
  `CREATE TABLE IF NOT EXISTS trip_course (
    trip_id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
];

const LIMITS = {
  title: 200,
  body: 4000,
  // Booking-site links carry long tokens; the booking box takes 2000 (#475).
  url: 2000,
  entriesPerTrip: 500,
  perDay: 50,
  days: 31,
  idLen: 80,
};
const TRIP_ID = /^[a-z0-9-]{1,40}$/;
const SCOPE = /^(trip|\d{4}-\d{2}-\d{2}|[a-z0-9:_-]{1,80})$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
/** An id the phone made (crypto.randomUUID), so a resend after a lost reply saves once (#480). */
const CLIENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const KINDS = ['note', 'link', 'place', 'review', 'pack', 'spend'] as const;
type Kind = (typeof KINDS)[number];

interface Row {
  id: string;
  kind: Kind;
  scope: string;
  title: string;
  body: string;
  url: string;
  time: string;
  rating: number;
  created_at: string;
}

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };
const bad = (error: string): { ok: false; error: string } => ({ ok: false, error });

const text = (v: unknown, max: number) =>
  typeof v === 'string' && v.length <= max ? v.trim() : v === undefined ? '' : null;

function cleanUrl(v: unknown): string | null | 'long' {
  if (typeof v === 'string' && v.trim().length > LIMITS.url) return 'long';
  const raw = text(v, LIMITS.url);
  if (raw === null) return null;
  if (!raw) return '';
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

function parseEntry(input: unknown, partial: boolean): Parsed<Partial<Row>> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return bad('내용이 올바르지 않아요.');
  const i = input as Record<string, unknown>;
  const out: Partial<Row> = {};
  if (!partial || i.scope !== undefined) {
    if (typeof i.scope !== 'string' || !SCOPE.test(i.scope))
      return bad('위치(scope)가 올바르지 않아요.');
    out.scope = i.scope;
  }
  for (const [key, max] of [
    ['title', LIMITS.title],
    ['body', LIMITS.body],
  ] as const) {
    if (!partial || i[key] !== undefined) {
      const v = text(i[key], max);
      if (v === null) return bad(`${key === 'title' ? '제목' : '메모'}가 너무 길어요.`);
      out[key] = v;
    }
  }
  if (!partial || i.url !== undefined) {
    const v = cleanUrl(i.url);
    if (v === 'long') return bad('링크가 너무 길어요.');
    if (v === null) return bad('링크는 http(s) 주소여야 해요.');
    out.url = v;
  }
  if (!partial || i.time !== undefined) {
    const v = text(i.time, 5);
    if (v === null || (v && !TIME.test(v))) return bad('시간은 HH:MM 형식이에요.');
    out.time = v;
  }
  if (i.rating !== undefined || (!partial && i.kind === 'review')) {
    const r = i.rating;
    if (typeof r !== 'number' || !Number.isInteger(r) || r < 1 || r > 5)
      return bad('별점은 1~5 정수예요.');
    out.rating = r;
  }
  if (!partial) {
    const kind = i.kind === undefined ? (out.url ? 'link' : 'note') : i.kind;
    if (!KINDS.includes(kind as Kind)) return bad('종류가 올바르지 않아요.');
    out.kind = kind as Kind;
    if (out.rating !== undefined && kind !== 'review') return bad('별점은 후기에만 쓸 수 있어요.');
    if (kind === 'review') return { ok: true, value: out };
    // Spending (#355): whole yen in the body, 1 to 99,999,999; or won as ₩ + 1 to 999,999,999
    // (사용자 2026-12-14: 원이든 엔이든).
    if (kind === 'spend')
      return /^(?:[1-9]\d{0,7}|₩[1-9]\d{0,8})$/.test(out.body ?? '')
        ? { ok: true, value: out }
        : bad('금액은 1엔 이상 숫자로 적어 주세요.');
    if (kind === 'place' || kind === 'pack' ? !out.title : !out.body && !out.title && !out.url)
      return bad(
        kind === 'place'
          ? '장소 이름이 필요해요.'
          : kind === 'pack'
            ? '챙길 것을 적어 주세요.'
            : '저장할 내용이 없어요.',
      );
  }
  return { ok: true, value: out };
}

function parseCourse(input: unknown): Parsed<Record<string, string[]>> {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return bad('코스가 올바르지 않아요.');
  const entries = Object.entries(input);
  if (entries.length > LIMITS.days * 2 + 6) return bad('코스 날짜가 너무 많아요.');
  const course: Record<string, string[]> = {};
  for (const [date, ids] of entries) {
    // Day lists are keyed by date; "picks" (♥), "packed" (packing ticks, #349) and
    // "theme:<date>" (where that day goes) and "stay:<night group>" (chosen hotel) sit beside them.
    if (!/^(\d{4}-\d{2}-\d{2}|picks|packed|theme:\d{4}-\d{2}-\d{2}|stay:[a-z]{1,20})$/.test(date))
      return bad('코스 날짜가 올바르지 않아요.');
    if (
      !Array.isArray(ids) ||
      ids.length > (date === 'picks' || date === 'packed' ? 200 : LIMITS.perDay) ||
      !ids.every((id) => typeof id === 'string' && id.length > 0 && id.length <= LIMITS.idLen)
    )
      return bad('코스 장소가 올바르지 않아요.');
    if (ids.length) course[date] = ids as string[];
  }
  return { ok: true, value: course };
}

export interface TripRoutesOptions {
  db: D1Like | undefined;
  getToken: (c: Context) => Promise<string | null>;
  now: () => Date;
}

/** Notes, links, user-added places and the chosen course of each trip (Cloudflare D1). */
export function createTripRoutes({ db, getToken, now }: TripRoutesOptions) {
  const routes = new Hono();
  let ready: Promise<void> | null = null;
  // Tables are created on first use; a failed attempt is retried, never cached.
  const ensure = (d: D1Like) =>
    (ready ??= d
      .batch(SCHEMA.map((sql) => d.prepare(sql)))
      .then(() => undefined)
      .catch((error: unknown) => {
        ready = null;
        throw error;
      }));

  const guard: MiddlewareHandler = async (c, next) => {
    if ((await getToken(c)) === null) return c.json({ error: '로그인이 필요해요.' }, 401);
    if (!db) return c.json({ error: '저장소가 아직 연결되지 않았어요.' }, 503);
    if (!TRIP_ID.test(c.req.param('tripId') ?? ''))
      return c.json({ error: '여행 주소가 올바르지 않아요.' }, 400);
    if (c.req.method !== 'GET' && !c.req.header('content-type')?.startsWith('application/json'))
      return c.json({ error: 'JSON만 받을 수 있어요.' }, 415);
    await ensure(db);
    await next();
  };
  routes.use('/:tripId', guard);
  routes.use('/:tripId/*', guard);

  const readBody = async (c: Context): Promise<unknown> => c.req.json().catch(() => null);

  routes.get('/:tripId', async (c) => {
    const trip = c.req.param('tripId');
    const entries = await db!
      .prepare(
        'SELECT id, kind, scope, title, body, url, time, rating, created_at FROM trip_entries WHERE trip_id = ? ORDER BY rowid',
      )
      .bind(trip)
      .all<Row>();
    const saved = await db!
      .prepare('SELECT data, updated_at FROM trip_course WHERE trip_id = ?')
      .bind(trip)
      .first<{ data: string; updated_at: string }>();
    return c.json({
      entries: entries.results,
      course: saved ? (JSON.parse(saved.data) as unknown) : {},
      // Which course this is, sent back on save so an older screen cannot overwrite it (#483).
      version: saved?.updated_at ?? '',
    });
  });

  const SELECT_ENTRY =
    'SELECT id, kind, scope, title, body, url, time, rating, created_at, trip_id FROM trip_entries WHERE id = ?';

  routes.post('/:tripId/entries', async (c) => {
    const trip = c.req.param('tripId');
    const input = await readBody(c);
    const parsed = parseEntry(input, false);
    if (!parsed.ok) return c.json({ error: parsed.error }, 400);
    const given = (input as { id?: unknown }).id;
    if (given !== undefined && (typeof given !== 'string' || !CLIENT_ID.test(given)))
      return c.json({ error: '기록 id가 올바르지 않아요.' }, 400);
    if (given) {
      // Sent again after a lost reply: the saved one, not a second copy.
      const had = await db!.prepare(SELECT_ENTRY).bind(given).first<Row & { trip_id: string }>();
      if (had) {
        if (had.trip_id !== trip) return c.json({ error: '이미 쓰인 id예요.' }, 409);
        const { trip_id: _t, ...row } = had;
        return c.json(row, 200);
      }
    }
    const count = await db!
      .prepare('SELECT COUNT(*) AS n FROM trip_entries WHERE trip_id = ?')
      .bind(trip)
      .first<{ n: number }>();
    if ((count?.n ?? 0) >= LIMITS.entriesPerTrip)
      return c.json({ error: '이 여행에 더는 저장할 수 없어요.' }, 409);
    const v = parsed.value;
    const row: Row = {
      id: given ?? crypto.randomUUID(),
      kind: v.kind!,
      scope: v.scope!,
      title: v.title ?? '',
      body: v.body ?? '',
      url: v.url ?? '',
      time: v.time ?? '',
      rating: v.rating ?? 0,
      created_at: now().toISOString(),
    };
    await db!
      .prepare(
        'INSERT OR IGNORE INTO trip_entries (id, trip_id, kind, scope, title, body, url, time, rating, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .bind(
        row.id,
        trip,
        row.kind,
        row.scope,
        row.title,
        row.body,
        row.url,
        row.time,
        row.rating,
        row.created_at,
      )
      .run();
    return c.json(row, 201);
  });

  routes.patch('/:tripId/entries/:id', async (c) => {
    const parsed = parseEntry(await readBody(c), true);
    if (!parsed.ok) return c.json({ error: parsed.error }, 400);
    const fields = Object.entries(parsed.value).filter(([k]) => k !== 'kind' && k !== 'id');
    if (!fields.length) return c.json({ error: '고칠 내용이 없어요.' }, 400);
    // Column names come from our own fixed key set above, never from the request.
    const set = fields.map(([k]) => `${k} = ?`).join(', ');
    const result = (await db!
      .prepare(`UPDATE trip_entries SET ${set} WHERE id = ? AND trip_id = ? RETURNING id`)
      .bind(...fields.map(([, v]) => v), c.req.param('id'), c.req.param('tripId'))
      .first<{ id: string }>()) as { id: string } | null;
    return result ? c.json({ ok: true }) : c.json({ error: '찾을 수 없어요.' }, 404);
  });

  routes.delete('/:tripId/entries/:id', async (c) => {
    const result = await db!
      .prepare('DELETE FROM trip_entries WHERE id = ? AND trip_id = ? RETURNING id')
      .bind(c.req.param('id'), c.req.param('tripId'))
      .first<{ id: string }>();
    return result ? c.json({ ok: true }) : c.json({ error: '찾을 수 없어요.' }, 404);
  });

  routes.put('/:tripId/course', async (c) => {
    const trip = c.req.param('tripId');
    const body = (await readBody(c)) as { course?: unknown; base?: unknown } | null;
    const parsed = parseCourse(body?.course);
    if (!parsed.ok) return c.json({ error: parsed.error }, 400);
    if (body?.base !== undefined && typeof body.base !== 'string')
      return c.json({ error: '코스 버전이 올바르지 않아요.' }, 400);
    // Time first (readable), then a random tail so two saves in one millisecond still differ.
    const version = `${now().toISOString()}~${crypto.randomUUID().slice(0, 8)}`;
    const data = JSON.stringify(parsed.value);
    // Saved only over the course this screen last saw (or any, from an app without a base).
    const result = await db!
      .prepare(
        `INSERT INTO trip_course (trip_id, data, updated_at) VALUES (?1, ?2, ?3)
         ON CONFLICT(trip_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at
         WHERE ?4 IS NULL OR trip_course.updated_at = ?4
         RETURNING updated_at`,
      )
      .bind(trip, data, version, typeof body?.base === 'string' ? body.base : null)
      .first<{ updated_at: string }>();
    if (!result) {
      const newer = await db!
        .prepare('SELECT data, updated_at FROM trip_course WHERE trip_id = ?')
        .bind(trip)
        .first<{ data: string; updated_at: string }>();
      return c.json(
        {
          error: '다른 화면에서 먼저 바뀌었어요.',
          course: newer ? (JSON.parse(newer.data) as unknown) : {},
          version: newer?.updated_at ?? '',
        },
        409,
      );
    }
    return c.json({ ok: true, version: result.updated_at });
  });

  return routes;
}
