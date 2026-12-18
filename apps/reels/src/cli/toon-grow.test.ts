import { afterEach, describe, expect, it, vi } from 'vitest';
import { grow } from './toon-grow.ts';
import type { PanelStore } from './toon-art.ts';

const ok = () =>
  new Response(JSON.stringify({ result: { image: Buffer.from('jpg').toString('base64') } }));
const quota = () =>
  new Response(JSON.stringify({ errors: [{ code: 4006, message: 'daily free allocation' }] }), {
    status: 429,
  });

describe('toon:grow (#633)', () => {
  afterEach(() => vi.unstubAllGlobals());
  process.env.REELS_ART_KEY = 'test';

  it('keeps drawing planned panels until the quota runs out, then stops quietly', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(ok()).mockResolvedValueOnce(ok()).mockResolvedValue(quota()),
    );
    const saved: string[] = [];
    const store: PanelStore = {
      list: async () => [],
      fetch: async () => {},
      save: async (_f, name) => {
        saved.push(name);
      },
    };
    const names = await grow(4, store);
    expect(names).toHaveLength(2);
    expect(saved).toEqual(names);
    expect(names[0]).toMatch(/^p_strawberry-broccoli_angry_/);
  });
});
