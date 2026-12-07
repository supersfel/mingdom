import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

const PUBLIC = new URL('../../public/', import.meta.url);
const read = (name: string) => readFileSync(new URL(name, PUBLIC), 'utf8');

type Handler = (event: unknown) => void;

/** Runs public/sw.js against a fake service-worker global and returns its fetch handler. */
function loadWorker() {
  const handlers = new Map<string, Handler>();
  const self = {
    location: { origin: 'https://hq.test' },
    addEventListener: (type: string, fn: Handler) => handlers.set(type, fn),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  };
  const cache = {
    match: vi.fn(async () => undefined),
    put: vi.fn(async () => {}),
    addAll: vi.fn(async () => {}),
  };
  const caches = { open: vi.fn(async () => cache), keys: vi.fn(async () => []), delete: vi.fn() };
  const fetchFn = vi.fn(async () => new Response('ok'));
  new Function('self', 'caches', 'fetch', read('sw.js'))(self, caches, fetchFn);
  const onFetch = handlers.get('fetch');
  if (!onFetch) throw new Error('no fetch handler');
  return (url: string, mode = 'cors', method = 'GET') => {
    const respondWith = vi.fn();
    onFetch({ request: { url, mode, method }, respondWith });
    return respondWith.mock.calls.length > 0;
  };
}

describe('installable app (PWA)', () => {
  it('has a manifest that opens full screen, with icons that exist', () => {
    const manifest = JSON.parse(read('manifest.webmanifest')) as {
      name: string;
      start_url: string;
      display: string;
      icons: { src: string; sizes: string }[];
    };
    expect(manifest.name).toBeTruthy();
    expect(manifest.start_url).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.map((i) => i.sizes)).toEqual(
      expect.arrayContaining(['192x192', '512x512']),
    );
    for (const icon of manifest.icons) {
      expect(existsSync(new URL(`.${icon.src}`, PUBLIC))).toBe(true);
    }
  });

  it('never touches sign-in or GitHub data, so private data is not kept on the phone', () => {
    const handles = loadWorker();
    expect(handles('https://hq.test/api/overview')).toBe(false);
    expect(handles('https://hq.test/auth/login', 'navigate')).toBe(false);
    expect(handles('https://hq.test/auth/callback?code=x', 'navigate')).toBe(false);
    expect(handles('https://other.test/x.js')).toBe(false);
    expect(handles('https://hq.test/api/x', 'cors', 'POST')).toBe(false);
  });

  it('serves the app shell and built files, so it opens fast and offline', () => {
    const handles = loadWorker();
    expect(handles('https://hq.test/', 'navigate')).toBe(true);
    expect(handles('https://hq.test/assets/index-abc.js')).toBe(true);
  });
});

describe('service worker notifications (#262)', () => {
  function load() {
    const handlers = new Map<string, Handler>();
    const showNotification = vi.fn(async () => {});
    const openWindow = vi.fn(async () => null);
    const self = {
      location: { origin: 'https://hq.test' },
      addEventListener: (type: string, fn: Handler) => handlers.set(type, fn),
      skipWaiting: vi.fn(),
      registration: { showNotification },
      clients: { claim: vi.fn(), matchAll: vi.fn(async () => []), openWindow },
    };
    new Function('self', 'caches', 'fetch', read('sw.js'))(self, {}, vi.fn());
    return { handlers, showNotification, openWindow };
  }

  it('shows the pushed message and only follows same-site paths', async () => {
    const { handlers, showNotification } = load();
    const waits: Promise<unknown>[] = [];
    const push = (data: unknown) =>
      handlers.get('push')!({
        data: { json: () => data },
        waitUntil: (p: Promise<unknown>) => waits.push(p),
      });
    push({ title: '새 릴스가 나왔어요 🎬', body: '축의금', url: '/?open=reels' });
    push({ title: 'x', body: 'y', url: 'https://evil.example/' });
    await Promise.all(waits);
    expect(showNotification).toHaveBeenNthCalledWith(
      1,
      '새 릴스가 나왔어요 🎬',
      expect.objectContaining({ body: '축의금', data: { url: '/?open=reels' } }),
    );
    expect(showNotification).toHaveBeenNthCalledWith(
      2,
      'x',
      expect.objectContaining({ data: { url: '/' } }),
    );
  });

  it('opens the app at the message page when tapped', async () => {
    const { handlers, openWindow } = load();
    const waits: Promise<unknown>[] = [];
    handlers.get('notificationclick')!({
      notification: { close: vi.fn(), data: { url: '/?open=reels' } },
      waitUntil: (p: Promise<unknown>) => waits.push(p),
    });
    await Promise.all(waits);
    expect(openWindow).toHaveBeenCalledWith('https://hq.test/?open=reels');
  });
});
