import { describe, expect, it, vi } from 'vitest';
import { retryAfterDeploy } from './reload-on-stale.ts';

const memory = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
};

describe('retryAfterDeploy (a screen file vanished because a new version was deployed)', () => {
  it('passes a good load straight through and forgets an earlier reload', async () => {
    const store = memory();
    store.setItem('hq.reloaded', '1');
    const reload = vi.fn();
    expect(await retryAfterDeploy(async () => 'ok', { store, reload })).toBe('ok');
    expect(reload).not.toHaveBeenCalled();
    expect(store.getItem('hq.reloaded')).toBeNull();
  });

  it('reloads the page once when the file is gone', async () => {
    const store = memory();
    const reload = vi.fn();
    const load = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));
    const pending = retryAfterDeploy(load, { store, reload });
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    expect(store.getItem('hq.reloaded')).toBe('1');
    void pending;
  });

  it('gives up (shows the error) if it already reloaded, so it never loops', async () => {
    const store = memory();
    store.setItem('hq.reloaded', '1');
    const reload = vi.fn();
    const load = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));
    await expect(retryAfterDeploy(load, { store, reload })).rejects.toThrow(/dynamically/);
    expect(reload).not.toHaveBeenCalled();
  });
});
