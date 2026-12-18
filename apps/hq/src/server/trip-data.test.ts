import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from './app.ts';
import { fakeD1 } from './sqlite-d1.ts';

const base = {
  repo: 'o/r',
  loadSnapshot: async () => ({ issues: [], pullRequests: [], projectFiles: [], closedTotal: 0 }),
};
const json = { 'content-type': 'application/json' };

function setup(signedIn = true) {
  const app = createApp({ ...base, getToken: async () => (signedIn ? 'tok' : null), db: fakeD1() });
  const call = (
    method: string,
    path: string,
    body?: unknown,
    headers: Record<string, string> = json,
  ) =>
    app.request(`/api/trips/nagoya-2027${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return { app, call };
}

describe('trip data API', () => {
  let t: ReturnType<typeof setup>;
  beforeEach(() => {
    t = setup();
  });

  it('starts empty', async () => {
    const res = await t.call('GET', '');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ entries: [], course: {}, version: '' });
  });

  it('adds a note and a link, newest last, and reads them back', async () => {
    const note = await t.call('POST', '/entries', { scope: 'trip', body: '여권 챙기기' });
    expect(note.status).toBe(201);
    const link = await t.call('POST', '/entries', {
      scope: '2027-01-12',
      title: '버스 시간표',
      url: 'https://example.com/bus',
    });
    expect(link.status).toBe(201);
    const { entries } = (await (await t.call('GET', '')).json()) as {
      entries: Record<string, string>[];
    };
    expect(entries.map((e) => e.body || e.title)).toEqual(['여권 챙기기', '버스 시간표']);
    expect(entries[1]).toMatchObject({
      scope: '2027-01-12',
      url: 'https://example.com/bus',
      kind: 'link',
    });
    expect(entries[0]).toMatchObject({ kind: 'note' });
  });

  it('takes a long booking link and a long tour name, and says clearly when a link is too long (#475)', async () => {
    const url = 'https://www.kkday.com/ko/order/detail?' + 'x=1&'.repeat(300);
    const res = await t.call('POST', '/entries', {
      scope: 'booking:other',
      title:
        '시라카와고·히다타카야마 당일 버스투어 (나고야역 출발, 한국어 가이드, 점심 포함) '.repeat(
          2,
        ),
      url,
    });
    expect(res.status).toBe(201);
    const long = await t.call('POST', '/entries', {
      scope: 'booking:other',
      title: 'x',
      url: 'https://a.com/?' + 'a'.repeat(2100),
    });
    expect(long.status).toBe(400);
    expect(await long.json()).toEqual({ error: '링크가 너무 길어요.' });
  });

  it('saves an entry once even when the phone sends it again with the same id (#480)', async () => {
    const id = '7f0c2a4e-1b2c-4d5e-8f90-123456789abc';
    const first = await t.call('POST', '/entries', {
      id,
      scope: 'trip',
      kind: 'spend',
      body: '1500',
    });
    expect(first.status).toBe(201);
    const again = await t.call('POST', '/entries', {
      id,
      scope: 'trip',
      kind: 'spend',
      body: '1500',
    });
    expect(again.status).toBe(200);
    expect(await again.json()).toMatchObject({ id, body: '1500' });
    const { entries } = (await (await t.call('GET', '')).json()) as { entries: unknown[] };
    expect(entries).toHaveLength(1);
    // Not a way into another trip's entry, and only our own id shape.
    const other = await t.app.request('/api/trips/other-trip/entries', {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ id, scope: 'trip', body: 'x' }),
    });
    expect(other.status).toBe(409);
    const bad = await t.call('POST', '/entries', { id: 'x; DROP', scope: 'trip', body: 'x' });
    expect(bad.status).toBe(400);
  });

  it('refuses a course saved over a newer one, and hands back the newer one (#483)', async () => {
    const read = async () =>
      (await (await t.call('GET', '')).json()) as { course: unknown; version: string };
    const v0 = (await read()).version;
    // Phone A and phone B both read v0. B saves first.
    const b = await t.call('PUT', '/course', { course: { picks: ['b'] }, base: v0 });
    expect(b.status).toBe(200);
    const { version: v1 } = (await b.json()) as { version: string };
    expect(v1).not.toBe(v0);
    // A still thinks it is v0: refused, with B's course to merge onto.
    const a = await t.call('PUT', '/course', { course: { picks: ['a'] }, base: v0 });
    expect(a.status).toBe(409);
    expect(await a.json()).toMatchObject({ course: { picks: ['b'] }, version: v1 });
    expect((await read()).course).toEqual({ picks: ['b'] });
    // Merged and sent on top of v1: saved.
    const again = await t.call('PUT', '/course', { course: { picks: ['b', 'a'] }, base: v1 });
    expect(again.status).toBe(200);
    // No base (an old app): saved as before.
    expect((await t.call('PUT', '/course', { course: { picks: ['c'] } })).status).toBe(200);
  });

  it('edits and deletes an entry', async () => {
    const { id } = (await (
      await t.call('POST', '/entries', { scope: 'trip', body: 'a' })
    ).json()) as { id: string };
    const edit = await t.call('PATCH', `/entries/${id}`, { body: 'b' });
    expect(edit.status).toBe(200);
    expect(
      ((await (await t.call('GET', '')).json()) as { entries: { body: string }[] }).entries[0]!
        .body,
    ).toBe('b');
    expect((await t.call('DELETE', `/entries/${id}`)).status).toBe(200);
    expect(((await (await t.call('GET', '')).json()) as { entries: unknown[] }).entries).toEqual(
      [],
    );
    expect((await t.call('DELETE', `/entries/${id}`)).status).toBe(404);
  });

  it('saves a user-added place with its time and memo', async () => {
    const res = await t.call('POST', '/entries', {
      kind: 'place',
      scope: '2027-01-13',
      title: '오스 라멘집',
      time: '12:30',
      body: '줄 길면 포기',
      url: 'https://maps.example.com/x',
    });
    expect(res.status).toBe(201);
    const { entries } = (await (await t.call('GET', '')).json()) as {
      entries: Record<string, string>[];
    };
    expect(entries[0]).toMatchObject({ kind: 'place', time: '12:30', title: '오스 라멘집' });
  });

  it('keeps trips separate', async () => {
    await t.call('POST', '/entries', { scope: 'trip', body: 'x' });
    const other = await t.app.request('/api/trips/other', { headers: json });
    expect(await other.json()).toEqual({ entries: [], course: {}, version: '' });
  });

  it('saves and returns the course', async () => {
    const put = await t.call('PUT', '/course', { course: { '2027-01-12': ['nagoya-castle'] } });
    expect(put.status).toBe(200);
    expect(((await (await t.call('GET', '')).json()) as { course: unknown }).course).toEqual({
      '2027-01-12': ['nagoya-castle'],
    });
  });

  it('keeps picks and day themes next to the day lists', async () => {
    const course = { picks: ['osu', 'u:abc'], 'theme:2027-01-14': ['gero'], '2027-01-13': ['osu'] };
    expect((await t.call('PUT', '/course', { course })).status).toBe(200);
    expect(((await (await t.call('GET', '')).json()) as { course: unknown }).course).toEqual(
      course,
    );
  });

  it('keeps the chosen stay and its booking next to the course', async () => {
    const course = { 'stay:gero': ['suimeikan', 'booked'], 'stay:nagoya': ['daiwa-taiko'] };
    expect((await t.call('PUT', '/course', { course })).status).toBe(200);
    expect(((await (await t.call('GET', '')).json()) as { course: unknown }).course).toEqual(
      course,
    );
    expect((await t.call('PUT', '/course', { course: { 'stay:../x': ['a'] } })).status).toBe(400);
  });

  it('keeps packing ticks and my own packing items (#349)', async () => {
    const course = { packed: ['pack:passport', 'u:abc'], '2027-01-13': ['osu'] };
    expect((await t.call('PUT', '/course', { course })).status).toBe(200);
    expect(((await (await t.call('GET', '')).json()) as { course: unknown }).course).toEqual(
      course,
    );
    const item = await t.call('POST', '/entries', { kind: 'pack', scope: 'trip', title: '우산' });
    expect(item.status).toBe(201);
    expect(await item.json()).toMatchObject({ kind: 'pack', title: '우산' });
    const empty = await t.call('POST', '/entries', { kind: 'pack', scope: 'trip', title: ' ' });
    expect(empty.status).toBe(400);
  });

  it('saves spending in whole yen on a date (#355)', async () => {
    const ok = await t.call('POST', '/entries', {
      kind: 'spend',
      scope: '2027-01-12',
      title: '식사',
      body: '3200',
    });
    expect(ok.status).toBe(201);
    expect(await ok.json()).toMatchObject({ kind: 'spend', body: '3200', title: '식사' });
    const won = await t.call('POST', '/entries', { kind: 'spend', scope: 'trip', body: '₩414000' });
    expect(won.status).toBe(201);
    for (const body of ['', '0', '12.5', 'abc', '123456789', '₩0', '₩1234567890', '₩12.5'])
      expect(
        (await t.call('POST', '/entries', { kind: 'spend', scope: '2027-01-12', body })).status,
      ).toBe(400);
  });

  it('saves a review with a 1-5 rating and a short comment', async () => {
    const res = await t.call('POST', '/entries', {
      kind: 'review',
      scope: 'nagoya-castle',
      rating: 4,
      body: '아침에 가면 한산',
    });
    expect(res.status).toBe(201);
    const { entries } = (await (await t.call('GET', '')).json()) as {
      entries: Record<string, unknown>[];
    };
    expect(entries[0]).toMatchObject({ kind: 'review', rating: 4, body: '아침에 가면 한산' });
    const id = entries[0]!.id as string;
    expect((await t.call('PATCH', `/entries/${id}`, { rating: 5 })).status).toBe(200);
    expect(
      ((await (await t.call('GET', '')).json()) as { entries: { rating: number }[] }).entries[0]!
        .rating,
    ).toBe(5);
  });

  describe('validation', () => {
    it.each([
      ['review without rating', { kind: 'review', scope: 'x', body: 'a' }],
      ['rating 0', { kind: 'review', scope: 'x', rating: 0 }],
      ['rating 6', { kind: 'review', scope: 'x', rating: 6 }],
      ['rating 3.5', { kind: 'review', scope: 'x', rating: 3.5 }],
      ['rating on a note', { kind: 'note', scope: 'x', body: 'a', rating: 3 }],
    ])('rejects %s', async (_n, body) => {
      expect((await t.call('POST', '/entries', body)).status).toBe(400);
    });

    it.each([
      ['nothing to save', { scope: 'trip' }],
      ['bad scope', { scope: 'x'.repeat(100), body: 'a' }],
      ['javascript: link', { scope: 'trip', url: 'javascript:alert(1)' }],
      ['too long body', { scope: 'trip', body: 'a'.repeat(4001) }],
      ['bad kind', { scope: 'trip', body: 'a', kind: 'evil' }],
      ['bad time', { scope: 'trip', kind: 'place', title: 'p', time: '25:99' }],
      ['place without a name', { scope: 'trip', kind: 'place', body: 'x' }],
    ])('rejects %s', async (_name, body) => {
      expect((await t.call('POST', '/entries', body)).status).toBe(400);
    });

    it('rejects a bad trip id and a course with junk', async () => {
      expect((await t.app.request('/api/trips/Bad%20Id', { headers: json })).status).toBe(400);
      expect((await t.call('PUT', '/course', { course: { d: 'x' } })).status).toBe(400);
    });

    it('refuses writes that are not JSON (cross-site form posts)', async () => {
      const res = await t.call('POST', '/entries', undefined, { 'content-type': 'text/plain' });
      expect(res.status).toBe(415);
    });

    it('caps how many entries one trip can hold', async () => {
      for (let i = 0; i < 500; i++)
        await t.call('POST', '/entries', { scope: 'trip', body: `n${i}` });
      expect((await t.call('POST', '/entries', { scope: 'trip', body: 'one more' })).status).toBe(
        409,
      );
    }, 30_000);
  });

  it('needs sign-in, and says so when no database is connected', async () => {
    const out = setup(false);
    expect((await out.call('GET', '')).status).toBe(401);
    const nodb = createApp({ ...base, getToken: async () => 'tok' });
    expect((await nodb.request('/api/trips/nagoya-2027')).status).toBe(503);
  });
});
