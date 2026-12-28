import { existsSync, readdirSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Each bundle copies every photo and voice clip: 420 of them had filled 41 GB (#945).
const state = vi.hoisted(() => ({ dirs: [] as string[], fail: '' }));
vi.mock('@remotion/bundler', () => ({
  bundle: async ({ outDir }: { outDir?: string }) => {
    const dir = outDir ?? (await mkdtemp(join(tmpdir(), 'bundle-test-')));
    state.dirs.push(dir);
    await writeFile(join(dir, 'photo.jpg'), 'x');
    if (state.fail === 'bundle') throw new Error('bundle broke');
    return dir;
  },
}));
const inBundle = async ({ serveUrl }: { serveUrl: string }) => {
  if (!existsSync(join(serveUrl, 'photo.jpg'))) throw new Error('bundle gone too early');
  if (state.fail === 'draw') throw new Error('draw broke');
};
vi.mock('@remotion/renderer', () => ({
  renderMedia: inBundle,
  renderStill: inBundle,
  selectComposition: async () => ({ durationInFrames: 300, fps: 30, props: {} }),
}));
const { page, render, stills } = await import('./render.ts');

const left = () => state.dirs.filter((d) => existsSync(d));

describe('the bundle of a render', () => {
  beforeEach(() => {
    state.dirs = [];
    state.fail = '';
  });
  afterEach(async () => {
    for (const d of left()) await rm(d, { recursive: true, force: true });
  });

  it.each([
    ['render', () => render('Long', 'o.mp4', {}, undefined, { file: 't.jpg', at: 1 })],
    ['page', () => page('Sheet', 'o.jpg', {}, 'public')],
    ['stills', () => stills('Long', 'out', [1, 2])],
  ])('is gone after %s, but not before the last frame', async (_, run) => {
    await run();
    expect(state.dirs).toHaveLength(1);
    expect(left()).toEqual([]);
  });

  it.each(['draw', 'bundle'])(
    'is gone when the %s step fails, and the error is kept',
    async (at) => {
      state.fail = at;
      await expect(stills('Long', 'out', [1])).rejects.toThrow(`${at} broke`);
      expect(state.dirs).toHaveLength(1);
      expect(left()).toEqual([]);
    },
  );

  it('never touches the folder of photos it was made from', async () => {
    const photos = await mkdtemp(join(tmpdir(), 'photos-test-'));
    await writeFile(join(photos, 'keep.jpg'), 'x');
    await page('Sheet', 'o.jpg', {}, photos);
    expect(readdirSync(photos)).toEqual(['keep.jpg']);
    await rm(photos, { recursive: true });
  });
});
