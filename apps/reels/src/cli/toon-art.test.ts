import { mkdtemp, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SAMPLES } from '../script.ts';
import { drawToon, TOON_DRAWN_FILE } from './toon-art.ts';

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
    await expect(drawToon(SAMPLES.toon, dir)).rejects.toThrow(/한도/);
    expect(await readFile(join(dir, TOON_DRAWN_FILE), 'utf8')).toBe('1');
  });

  it('records nothing when the first panel already hits the quota (no neurons spent)', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'toon-'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(quota()));
    await expect(drawToon(SAMPLES.toon, dir)).rejects.toThrow(/한도/);
    expect(existsSync(join(dir, TOON_DRAWN_FILE))).toBe(false);
  });
});
