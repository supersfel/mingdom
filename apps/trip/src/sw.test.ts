// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

const code = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
const ORIGIN = 'https://trip.example';

/** Runs public/sw.js against a fake worker scope and returns its fetch handler. */
function boot(opts: {
  cached?: Record<string, string>;
  network?: (url: string) => Promise<Response>;
}) {
  const listeners: Record<string, (e: unknown) => void> = {};
  const store = new Map(Object.entries(opts.cached ?? {}).map(([k, v]) => [k, new Response(v)]));
  const cache = {
    match: async (key: string | Request) =>
      store.get(typeof key === 'string' ? key : new URL(key.url).pathname)?.clone(),
    put: vi.fn(async (key: string | Request, res: Response) => {
      store.set(typeof key === 'string' ? key : new URL(key.url).pathname, res);
    }),
    addAll: vi.fn(async () => {}),
  };
  const caches = {
    open: async () => cache,
    match: cache.match,
    keys: async () => [],
    delete: vi.fn(),
  };
  const fetch = vi.fn(opts.network ?? (async () => new Response('net')));
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, fn: (e: unknown) => void) => (listeners[type] = fn),
    skipWaiting: vi.fn(),
    clients: { claim: vi.fn() },
  };
  new Function('self', 'caches', 'fetch', code)(self, caches, fetch);
  const onFetch = (
    path: string,
    init: { method?: string; mode?: string; origin?: string } = {},
  ) => {
    let responded: Promise<Response> | undefined;
    const request = {
      url: `${init.origin ?? ORIGIN}${path}`,
      method: init.method ?? 'GET',
      mode: init.mode ?? 'cors',
    };
    listeners.fetch?.({ request, respondWith: (p: Promise<Response>) => (responded = p) });
    return responded;
  };
  return { onFetch, fetch, cache };
}

describe('service worker', () => {
  it('leaves other sites and non-GET requests alone', () => {
    const { onFetch } = boot({});
    expect(onFetch('/x', { origin: 'https://cdn.jsdelivr.net' })).toBeUndefined();
    expect(onFetch('/', { method: 'POST' })).toBeUndefined();
  });

  it('loads pages from the network and keeps a copy', async () => {
    const { onFetch, cache } = boot({ network: async () => new Response('fresh') });
    expect(await (await onFetch('/', { mode: 'navigate' }))!.text()).toBe('fresh');
    expect(cache.put).toHaveBeenCalled();
  });

  it('opens the saved page when offline', async () => {
    const { onFetch } = boot({
      cached: { '/': 'saved' },
      network: () => Promise.reject(new Error('offline')),
    });
    expect(await (await onFetch('/records', { mode: 'navigate' }))!.text()).toBe('saved');
  });

  it('serves hashed assets from the cache without the network', async () => {
    const { onFetch, fetch } = boot({ cached: { '/assets/app-1.js': 'js' } });
    expect(await (await onFetch('/assets/app-1.js'))!.text()).toBe('js');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('inside the mingdom app', () => {
  it('can be shown inside mingdom, and nowhere else', async () => {
    const { readFileSync } = await import('node:fs');
    const { resolve } = await import('node:path');
    const headers = readFileSync(resolve(process.cwd(), 'public/_headers'), 'utf8');
    expect(headers).toContain('frame-ancestors https://mingdom-hq.supersfel.workers.dev;');
  });
});
