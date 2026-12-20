import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAMPLES } from '../script.ts';
import {
  auth,
  drawPanel,
  drawToon,
  TOON_DRAWN_FILE,
  TOON_QUOTA_FILE,
  type PanelStore,
} from './toon-art.ts';

const store = (names: string[] = []) => {
  const saved: string[] = [];
  const got: string[] = [];
  const s: PanelStore = {
    list: async () => names,
    fetch: async (name, dest) => {
      got.push(name);
      await writeFile(dest, 'lib');
    },
    save: async (_file, name) => {
      saved.push(name);
    },
  };
  return { s, saved, got };
};

const ok = () =>
  new Response(JSON.stringify({ result: { image: Buffer.from('jpg').toString('base64') } }));
const quota = () =>
  new Response(JSON.stringify({ errors: [{ code: 4006, message: 'daily free allocation' }] }), {
    status: 429,
  });

describe('drawToon spend record (#627: only a draw that spent neurons blocks toon for 24h)', () => {
  afterEach(() => vi.unstubAllGlobals());
  process.env.REELS_ART_KEY = 'test';

  it('counts panels drawn even when a later panel hits the quota', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'toon-'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(ok()).mockResolvedValue(quota()));
    await expect(drawToon(SAMPLES.toon, dir, { store: store().s })).rejects.toThrow(/한도/);
    expect(await readFile(join(dir, TOON_DRAWN_FILE), 'utf8')).toBe('1');
  });

  it('marks a quota hit on the first panel (#669) so the next run does not pick toon again', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'toon-'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(quota()));
    await expect(drawToon(SAMPLES.toon, dir, { store: store().s })).rejects.toThrow(/한도/);
    expect(existsSync(join(dir, TOON_DRAWN_FILE))).toBe(false);
    expect(existsSync(join(dir, TOON_QUOTA_FILE))).toBe(true);
  });

  it('leaves no quota mark when every panel was drawn', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'toon-'));
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async () => ok()),
    );
    await drawToon(SAMPLES.toon, dir, { store: store().s });
    expect(existsSync(join(dir, TOON_QUOTA_FILE))).toBe(false);
  });
});

describe('drawToon with the panel library (#633)', () => {
  afterEach(() => vi.unstubAllGlobals());
  const lib = [
    'p_strawberry-broccoli_happy_cafe_1-0.jpg',
    'p_strawberry-broccoli_shock_cafe_1-1.jpg',
    'p_strawberry-broccoli_angry_cafe_1-2.jpg',
  ];

  it('fills the rest from the library when the quota runs out, and keeps what it drew', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'toon-'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(ok()).mockResolvedValue(quota()));
    const { s, saved, got } = store(lib);
    const photos = await drawToon(SAMPLES.toon, dir, { store: s });
    expect(Object.keys(photos)).toEqual(
      expect.arrayContaining(['line0', 'line1', 'line2', 'hook']),
    );
    expect(got).toEqual([
      'p_strawberry-broccoli_shock_cafe_1-1.jpg',
      'p_strawberry-broccoli_angry_cafe_1-2.jpg',
    ]);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatch(/^p_strawberry-broccoli_happy_cafe_\d{12}-0\.jpg$/);
  });

  it('draws nothing when told the quota is spent, and builds every panel from the library', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'toon-'));
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    const { s, got } = store(lib);
    await drawToon(SAMPLES.toon, dir, { store: s, draw: false });
    expect(f).not.toHaveBeenCalled();
    expect(got).toHaveLength(3);
    expect(existsSync(join(dir, TOON_DRAWN_FILE))).toBe(false);
    expect(existsSync(join(dir, TOON_QUOTA_FILE))).toBe(false);
  });

  it('still gives the quota error when the library has no panel with those characters', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'toon-'));
    vi.stubGlobal('fetch', vi.fn());
    await expect(
      drawToon(SAMPLES.toon, dir, { store: store(['p_carrot_calm_any_1-0.jpg']).s, draw: false }),
    ).rejects.toThrow(/한도/);
  });
});

describe('local login refresh (#630: an expired wrangler token gave 401 on the PC)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('refreshes the login once on 401 and draws', async () => {
    const key = process.env.REELS_ART_KEY;
    delete process.env.REELS_ART_KEY;
    process.env.CLOUDFLARE_API_TOKEN = 'old';
    const refresh = vi.spyOn(auth, 'refresh').mockResolvedValue();
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({ errors: [{ code: 10000, message: 'Authentication error' }] }),
            { status: 401 },
          ),
        )
        .mockResolvedValue(ok()),
    );
    try {
      expect((await drawPanel('a dot', [])).toString()).toBe('jpg');
      expect(refresh).toHaveBeenCalledTimes(1);
    } finally {
      process.env.REELS_ART_KEY = key;
      delete process.env.CLOUDFLARE_API_TOKEN;
      refresh.mockRestore();
    }
  });
});
