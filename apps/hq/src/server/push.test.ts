import { describe, expect, it, vi } from 'vitest';
import { fakeD1 } from './sqlite-d1.ts';
import {
  alertsFor,
  checkSubscription,
  createPushRoutes,
  isQuiet,
  newsSince,
  runNotify,
} from './push.ts';
import { b64url } from './webpush.ts';

// A real P-256 point, so encryption works in runNotify.
const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
  'deriveBits',
])) as CryptoKeyPair;
const p256dh = b64url(await crypto.subtle.exportKey('raw', pair.publicKey));
const auth = b64url(new Uint8Array(16).fill(1));
const sub = (endpoint = 'https://fcm.googleapis.com/fcm/send/abc') => ({
  endpoint,
  keys: { p256dh, auth },
});

describe('checkSubscription', () => {
  it('accepts a browser push subscription', () => {
    expect(checkSubscription(sub())).toEqual({ endpoint: sub().endpoint, p256dh, auth });
  });
  it('only sends to real push services over https (no SSRF to other hosts)', () => {
    expect(checkSubscription(sub('https://evil.example/x'))).toBeNull();
    expect(checkSubscription(sub('http://fcm.googleapis.com/x'))).toBeNull();
    expect(checkSubscription(sub('https://web.push.apple.com/abc'))).not.toBeNull();
    expect(
      checkSubscription(sub('https://updates.push.services.mozilla.com/wpush/v2/x')),
    ).not.toBeNull();
    expect(checkSubscription({ endpoint: sub().endpoint, keys: { p256dh: 'x', auth } })).toBeNull();
    expect(checkSubscription('nope')).toBeNull();
  });
});

describe('push routes', () => {
  const app = (token: string | null = 'tok') =>
    createPushRoutes({
      db: fakeD1(),
      getToken: async () => token,
      seal: async (t) => `sealed:${t}`,
    });

  it('gives the public key, stores and forgets a subscription', async () => {
    const a = app();
    const key = (await (await a.request('/key')).json()) as { publicKey: string };
    expect(key.publicKey).toMatch(/^[\w-]{87}$/);
    // Same key every time (kept in D1).
    expect(((await (await a.request('/key')).json()) as { publicKey: string }).publicKey).toBe(
      key.publicKey,
    );
    const post = (body: unknown, method = 'POST') =>
      a.request('/subscription', {
        method,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    expect((await post(sub())).status).toBe(204);
    expect(
      (await post({ endpoint: 'https://evil.example/x', keys: { p256dh, auth } })).status,
    ).toBe(400);
    expect((await post({ endpoint: sub().endpoint }, 'DELETE')).status).toBe(204);
  });

  it('needs sign-in and JSON', async () => {
    expect((await app(null).request('/subscription', { method: 'POST', body: '{}' })).status).toBe(
      401,
    );
    expect(
      (
        await app().request('/subscription', {
          method: 'POST',
          body: 'x',
          headers: { 'content-type': 'text/plain' },
        })
      ).status,
    ).toBe(415);
  });
});

describe('newsSince', () => {
  const since = '2026-12-07T00:00:00Z';
  it('tells about new reels and finished work, not about reel requests or PRs', () => {
    const news = newsSince(
      [
        {
          tag_name: 'reels/20261207-1900-card',
          name: '축의금 5만원 vs 10만원',
          created_at: '2026-12-07T10:00:00Z',
        },
        {
          tag_name: 'reels/20261206-1900-card',
          name: '어제 것',
          created_at: '2026-12-06T10:00:00Z',
        },
      ],
      [
        {
          number: 5,
          title: '할 일 추가',
          closed_at: '2026-12-07T03:00:00Z',
          state_reason: 'completed',
          labels: [],
        },
        {
          number: 6,
          title: '릴스 요청: x',
          closed_at: '2026-12-07T03:00:00Z',
          state_reason: 'completed',
          labels: [{ name: 'reels:request' }],
        },
        {
          number: 7,
          title: '안 함',
          closed_at: '2026-12-07T03:00:00Z',
          state_reason: 'not_planned',
          labels: [],
        },
        {
          number: 8,
          title: 'PR',
          closed_at: '2026-12-07T03:00:00Z',
          state_reason: null,
          labels: [],
          pull_request: {},
        },
        {
          number: 9,
          title: '옛날',
          closed_at: '2026-12-06T03:00:00Z',
          state_reason: 'completed',
          labels: [],
        },
      ],
      since,
    );
    expect(news).toEqual([
      { title: '새 릴스가 나왔어요 🎬', body: '축의금 5만원 vs 10만원', url: '/#projects/reels' },
      { title: '끝났어요 ✅', body: '할 일 추가', url: '/' },
    ]);
  });
  it('folds a burst into one message', () => {
    const issues = Array.from({ length: 7 }, (_, i) => ({
      number: i + 1,
      title: `일 ${i + 1}`,
      closed_at: '2026-12-07T03:00:00Z',
      state_reason: 'completed',
      labels: [],
    }));
    const news = newsSince([], issues, since);
    expect(news).toHaveLength(1);
    expect(news[0]!.title).toBe('끝났어요 ✅ 7개');
  });
});

describe('push tidy (#463)', () => {
  const since = '2026-12-07T00:00:00Z';
  const done = (number: number, title: string, labels: string[] = []) => ({
    number,
    title,
    closed_at: '2026-12-07T03:00:00Z',
    state_reason: 'completed',
    labels: labels.map((name) => ({ name })),
  });
  it('finished work is one message, in plain words', () => {
    const news = newsSince(
      [],
      [
        done(448, 'feat(hq): 확인할 일·알림 정리 (#448)'),
        done(444, 'feat(repo)!: 자동 루프 감시'),
        done(450, '자동 작업이 멈췄어요 (감시)', ['watchdog']),
        done(325, '물어볼 것', ['needs:user']),
      ],
      since,
    );
    expect(news).toEqual([
      { title: '끝났어요 ✅ 2개', body: '확인할 일·알림 정리 · 자동 루프 감시', url: '/' },
    ]);
  });
  it('a long list is cut short', () => {
    const many = Array.from({ length: 30 }, (_, i) => done(i, `꽤 긴 이름의 작업 번호 ${i}`));
    const [m] = newsSince([], many, since);
    expect([...m!.body].length).toBeLessThanOrEqual(100);
    expect(m!.body.endsWith('…')).toBe(true);
  });
  it('many new reels fold into one', () => {
    const reels = [1, 2, 3].map((i) => ({
      tag_name: `reels/2026120${i}`,
      name: `릴스 ${i}`,
      created_at: '2026-12-07T10:00:00Z',
    }));
    expect(newsSince(reels, [], since)).toEqual([
      {
        title: '새 릴스 3개가 나왔어요 🎬',
        body: '릴스 1 · 릴스 2 · 릴스 3',
        url: '/#projects/reels',
      },
    ]);
  });
  it('quiet hours are 23:00-08:00 in Korea', () => {
    expect(isQuiet(new Date('2026-12-07T14:30:00Z'))).toBe(true); // 23:30 KST
    expect(isQuiet(new Date('2026-12-07T22:59:00Z'))).toBe(true); // 07:59 KST
    expect(isQuiet(new Date('2026-12-07T23:00:00Z'))).toBe(false); // 08:00 KST
    expect(isQuiet(new Date('2026-12-07T13:59:00Z'))).toBe(false); // 22:59 KST
  });
});

describe('runNotify', () => {
  it('first run only sets the starting point; later runs push news and drop gone browsers', async () => {
    const db = fakeD1();
    const routes = createPushRoutes({
      db,
      getToken: async () => 'tok',
      seal: async (t) => `sealed:${t}`,
    });
    await routes.request('/subscription', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(sub()),
    });
    const gh = vi.fn(async (url: string) => {
      if (url.includes('/releases'))
        return Response.json([
          {
            tag_name: 'reels/20261207-1900-card',
            name: '새 릴스',
            created_at: '2026-12-07T10:00:00Z',
          },
        ]);
      if (url.includes('/issues')) return Response.json([]);
      return new Response(null, { status: 410 }); // the push service: browser is gone
    });
    const deps = {
      db,
      repo: 'supersfel/mingdom',
      unseal: async () => 'tok',
      fetchImpl: gh as never,
    };

    expect(await runNotify({ ...deps, now: () => new Date('2026-12-07T09:00:00Z') })).toEqual({
      sent: 0,
      gone: 0,
    });
    expect(await runNotify({ ...deps, now: () => new Date('2026-12-07T10:05:00Z') })).toEqual({
      sent: 0,
      gone: 1,
    });
    const pushCall = gh.mock.calls.find(([u]) => String(u).startsWith('https://fcm'));
    expect(pushCall).toBeDefined();
    const ghCall = gh.mock.calls.find(([u]) => String(u).includes('/issues')) as unknown as [
      string,
      RequestInit,
    ];
    expect(ghCall[0]).toContain('since=2026-12-07T09%3A00%3A00.000Z');
    expect((ghCall[1].headers as Record<string, string>).authorization).toBe('Bearer tok');
    // Gone browser deleted: the next run sends to nobody.
    expect(await runNotify({ ...deps, now: () => new Date('2026-12-07T10:10:00Z') })).toEqual({
      sent: 0,
      gone: 0,
    });
  });
});

describe('runNotify at night (#463)', () => {
  it('holds news overnight and sends it at 8, but alerts go at once', async () => {
    const db = fakeD1();
    const routes = createPushRoutes({
      db,
      getToken: async () => 'tok',
      seal: async (x) => `s:${x}`,
    });
    await routes.request('/subscription', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(sub()),
    });
    let blocked = false;
    const pushes: string[] = [];
    const gh = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.includes('/releases'))
        return Response.json([
          { tag_name: 'reels/x', name: '밤 릴스', created_at: '2026-12-07T15:00:00Z' },
        ]);
      if (url.includes('state=open'))
        return Response.json(
          blocked ? [{ number: 9, title: '막힌 일', labels: [{ name: 'blocked' }] }] : [],
        );
      if (url.includes('/issues')) return Response.json([]);
      pushes.push(String(init?.body ?? ''));
      return new Response(null, { status: 201 });
    });
    const deps = { db, repo: 'r/r', unseal: async () => null, fetchImpl: gh as never };
    await runNotify({ ...deps, now: () => new Date('2026-12-07T14:00:00Z') }); // 23:00 KST, first look
    expect((await runNotify({ ...deps, now: () => new Date('2026-12-07T16:00:00Z') })).sent).toBe(
      0,
    );
    blocked = true;
    expect((await runNotify({ ...deps, now: () => new Date('2026-12-07T17:00:00Z') })).sent).toBe(
      1,
    );
    expect((await runNotify({ ...deps, now: () => new Date('2026-12-07T23:05:00Z') })).sent).toBe(
      1,
    );
  });
});

describe('alertsFor (#428: blocked work reaches the phone at once)', () => {
  const ask = (body: string) => ({
    number: 325,
    title: '사용자에게 물어볼 것 모음',
    body,
    labels: [{ name: 'needs:user' }],
  });
  const blocked = (number: number, title: string) => ({
    number,
    title,
    body: '',
    labels: [{ name: 'blocked' }, { name: 'app:reels' }],
  });

  it('first look only remembers what is there, so an old backlog never floods the phone', () => {
    const r = alertsFor([ask('- [ ] 인스타 계정 만들기'), blocked(58, '광고')], null);
    expect(r.messages).toEqual([]);
    expect(r.seen.sort()).toEqual(['ask:인스타 계정 만들기', 'blocked:58']);
  });

  it('tells about a new ask item and a newly blocked issue, once', () => {
    const seen = ['ask:인스타 계정 만들기'];
    const issues = [
      ask('- [ ] 인스타 계정 만들기\n- [ ] 유튜브 다시 연결\n- [x] 끝난 일'),
      blocked(431, '릴스 자동 실행 실패: 업로드'),
      { number: 9, title: '그냥 이슈', body: '- [ ] x', labels: [{ name: 'type:feat' }] },
    ];
    const r = alertsFor(issues, seen);
    expect(r.messages).toEqual([
      { title: '확인해 주세요 🙋', body: '유튜브 다시 연결', url: '/' },
      { title: '막혔어요 ⛔', body: '#431 릴스 자동 실행 실패: 업로드', url: '/' },
    ]);
    expect(alertsFor(issues, r.seen).messages).toEqual([]);
  });

  it('skips pull requests labelled blocked', () => {
    const r = alertsFor([{ ...blocked(5, 'pr'), pull_request: {} }], []);
    expect(r.messages).toEqual([]);
  });
});

describe('runNotify alerts', () => {
  it('pushes a new ask item even when there is no other news', async () => {
    const db = fakeD1();
    await createPushRoutes({ db, getToken: async () => 'tok', seal: async (t) => t }).request(
      '/subscription',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(sub()),
      },
    );
    let body = '- [ ] 옛 항목';
    const gh = vi.fn(async (url: string) => {
      if (url.includes('/releases')) return Response.json([]);
      if (url.includes('state=open'))
        return Response.json([
          { number: 325, title: 'asks', body, labels: [{ name: 'needs:user' }] },
        ]);
      if (url.includes('/issues')) return Response.json([]);
      return new Response(null, { status: 201 });
    });
    const deps = {
      db,
      repo: 'supersfel/mingdom',
      unseal: async () => 'tok',
      fetchImpl: gh as never,
    };
    await runNotify({ ...deps, now: () => new Date('2026-12-11T00:00:00Z') });
    expect((await runNotify({ ...deps, now: () => new Date('2026-12-11T00:05:00Z') })).sent).toBe(
      0,
    );
    body = '- [ ] 옛 항목\n- [ ] 새 항목';
    expect((await runNotify({ ...deps, now: () => new Date('2026-12-11T00:10:00Z') })).sent).toBe(
      1,
    );
    expect((await runNotify({ ...deps, now: () => new Date('2026-12-11T00:15:00Z') })).sent).toBe(
      0,
    );
  });
});
