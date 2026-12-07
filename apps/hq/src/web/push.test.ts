import { describe, expect, it, vi } from 'vitest';
import { keyBytes, pushControl, type PushEnv } from './push.ts';

function env(over: Partial<PushEnv> = {}) {
  let sub: { endpoint: string; toJSON(): unknown; unsubscribe(): Promise<boolean> } | null = null;
  const subscribe = vi.fn(async () => {
    sub = {
      endpoint: 'https://fcm.googleapis.com/x',
      toJSON: () => ({
        endpoint: 'https://fcm.googleapis.com/x',
        keys: { p256dh: 'p', auth: 'a' },
      }),
      unsubscribe: vi.fn(async () => {
        sub = null;
        return true;
      }),
    };
    return sub;
  });
  const fetchImpl = vi.fn(async (url: string, _init?: RequestInit) =>
    url === '/api/push/key'
      ? Response.json({ publicKey: 'BAAA' })
      : new Response(null, { status: 204 }),
  );
  const e: PushEnv = {
    permission: () => 'default',
    requestPermission: vi.fn(async () => 'granted' as NotificationPermission),
    pushManager: async () => ({ getSubscription: async () => sub, subscribe }),
    fetchImpl: fetchImpl as never,
    ...over,
  };
  return { e, subscribe, fetchImpl };
}

describe('pushControl', () => {
  it('is unsupported without service worker push', async () => {
    const { e } = env({ pushManager: async () => null });
    expect(await pushControl(e).state()).toBe('unsupported');
  });

  it('turns on: asks, subscribes with our key, and tells the server', async () => {
    const { e, subscribe, fetchImpl } = env();
    const p = pushControl(e);
    expect(await p.state()).toBe('off');
    expect(await p.on()).toBe('on');
    expect(subscribe).toHaveBeenCalledWith({
      userVisibleOnly: true,
      applicationServerKey: keyBytes('BAAA'),
    });
    const [, init] = fetchImpl.mock.calls.find(
      ([u]) => u === '/api/push/subscription',
    ) as unknown as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['content-type']).toBe('application/json');
    expect(await p.state()).toBe('on');
  });

  it('says blocked when the phone refuses', async () => {
    const { e } = env({ requestPermission: async () => 'denied' });
    expect(await pushControl(e).on()).toBe('denied');
  });

  it('turns off on the phone and on the server', async () => {
    const { e, fetchImpl } = env();
    const p = pushControl(e);
    await p.on();
    expect(await p.off()).toBe('off');
    expect(
      fetchImpl.mock.calls.some(
        ([u, i]) => u === '/api/push/subscription' && i?.method === 'DELETE',
      ),
    ).toBe(true);
  });
});

describe('keyBytes', () => {
  it('turns the base64url key into bytes', () => {
    expect([...keyBytes('AQID')]).toEqual([1, 2, 3]);
  });
});
