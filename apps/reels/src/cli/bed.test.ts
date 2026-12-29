import { RenderInternals } from '@remotion/renderer';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BED_RATE, wavHeader } from '../bed.ts';
import { addBed } from './bed.ts';

// The real ffmpeg on a one-second video: it cannot write every format (m4a failed, #1018).
describe('addBed', () => {
  let dir = '';
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'reels-bed-'));
    const pcm = Int16Array.from({ length: BED_RATE * 2 }, (_, i) =>
      Math.round(Math.sin(i / 40) * 8000),
    );
    await writeFile(join(dir, 'v.wav'), [wavHeader(pcm.byteLength, 2), new Uint8Array(pcm.buffer)]);
    const png = { create: { width: 64, height: 64, channels: 3, background: '#123' } } as const;
    for (let i = 0; i < 10; i++)
      await sharp(png)
        .png()
        .toFile(join(dir, `p${i}.png`));
    await RenderInternals.callFf({
      bin: 'ffmpeg',
      args: [
        ...['-y', '-v', 'error', '-framerate', '10', '-i', join(dir, 'p%d.png')],
        ...['-i', join(dir, 'v.wav'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac'],
        join(dir, 'reel.mp4'),
      ],
      indent: false,
      logLevel: 'error',
      binariesDirectory: null,
      cancelSignal: undefined,
    });
  }, 30_000);
  afterAll(() => rm(dir, { recursive: true, force: true }));

  it('adds music once, keeps the voice track and leaves no scraps', async () => {
    expect(await addBed(join(dir, 'reel.mp4'))).toBe(true);
    expect(await addBed(join(dir, 'reel.mp4'))).toBe(false);
    const left = (await readdir(dir)).filter((f) => f.startsWith('reel'));
    expect(left.sort()).toEqual(['reel-voice.aac', 'reel.mp4']);
  }, 30_000);
});
