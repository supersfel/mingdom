// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildIn, checkForUpdate, watchForUpdates } from './update.ts';

const page = (hash: string) =>
  `<!doctype html><script type="module" crossorigin src="/assets/index-${hash}.js"></script>`;

afterEach(() => {
  document.head.innerHTML = '';
  vi.restoreAllMocks();
});

describe('buildIn', () => {
  it('finds the built script name in a page', () => {
    expect(buildIn(page('Ab12_x'))).toBe('/assets/index-Ab12_x.js');
    expect(buildIn('<script src="/main.tsx"></script>')).toBeNull();
  });
});

describe('checkForUpdate', () => {
  const running = (hash: string) => {
    document.head.innerHTML = page(hash);
  };

  it('reloads when the server has a newer build', async () => {
    running('old');
    const reload = vi.fn();
    const fetchImpl = vi.fn(async () => new Response(page('new')));
    expect(await checkForUpdate({ fetchImpl, reload })).toBe(true);
    expect(reload).toHaveBeenCalledOnce();
    expect(fetchImpl).toHaveBeenCalledWith('/', { cache: 'no-store' });
  });

  it('does nothing when the build is the same, offline, or in development', async () => {
    const reload = vi.fn();
    running('same');
    expect(
      await checkForUpdate({ fetchImpl: async () => new Response(page('same')), reload }),
    ).toBe(false);
    expect(
      await checkForUpdate({
        fetchImpl: async () => {
          throw new TypeError('offline');
        },
        reload,
      }),
    ).toBe(false);
    document.head.innerHTML = '<script type="module" src="/main.tsx"></script>';
    expect(await checkForUpdate({ fetchImpl: async () => new Response(page('x')), reload })).toBe(
      false,
    );
    expect(reload).not.toHaveBeenCalled();
  });
});

describe('watchForUpdates', () => {
  it('checks when the app comes back to the screen', () => {
    const check = vi.fn(async () => false);
    const stop = watchForUpdates(check);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(check).toHaveBeenCalledOnce();
    stop();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(check).toHaveBeenCalledOnce();
  });
});
