import { describe, expect, it, vi } from 'vitest';
import { fakeD1 } from './sqlite-d1.ts';
import { checkSubscription, createPushRoutes, newsSince, runNotify } from './push.ts';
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
      { title: '끝났어요 ✅', body: '#5 할 일 추가', url: '/' },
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
    expect(news[0]!.body).toMatch(/7개/);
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
