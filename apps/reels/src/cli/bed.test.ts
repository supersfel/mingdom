import { RenderInternals } from '@remotion/renderer';
import { copyFile, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BED_RATE, readPcm, wavHeader } from '../bed.ts';
import { loudness, TARGET } from '../loudness.ts';
import { addBed, loudenVideo } from './bed.ts';

// The real ffmpeg on a one-second video: it cannot write every format (m4a failed, #1018).
describe('addBed', () => {
  let dir = '';
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'reels-bed-'));
    const pcm = Int16Array.from({ length: BED_RATE * 2 }, (_, i) =>
      Math.round(Math.sin(i / 40) * 3000),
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
    await copyFile(join(dir, 'reel.mp4'), join(dir, 'plain.mp4'));
  }, 30_000);
  afterAll(() => rm(dir, { recursive: true, force: true }));

  it('adds music once, keeps the voice track and leaves no scraps', async () => {
    expect(await addBed(join(dir, 'reel.mp4'))).toBe(true);
    expect(await addBed(join(dir, 'reel.mp4'))).toBe(false);
    const left = (await readdir(dir)).filter((f) => f.startsWith('reel'));
    expect(left.sort()).toEqual(['reel-voice.aac', 'reel.mp4']);
  }, 30_000);

  const heard = async (video: string) => {
    const wav = join(dir, 'heard.wav');
    await RenderInternals.callFf({
      bin: 'ffmpeg',
      args: ['-y', '-v', 'error', '-i', video, '-vn', '-c:a', 'pcm_s16le', '-ac', '2', wav],
      indent: false,
      logLevel: 'error',
      binariesDirectory: null,
      cancelSignal: undefined,
    });
    return loudness(readPcm(await readFile(wav)), 2);
  };

  it('comes out at the loudness YouTube plays at (#1041)', async () => {
    await copyFile(join(dir, 'reel.mp4'), join(dir, 'loud.mp4'));
    await addBed(join(dir, 'loud.mp4'));
    expect(await heard(join(dir, 'loud.mp4'))).toBeCloseTo(TARGET, 0);
  }, 30_000);

  it('raises a finished video without adding music, once', async () => {
    const video = join(dir, 'music.mp4');
    await copyFile(join(dir, 'plain.mp4'), video);
    expect(await loudenVideo(video, -16)).toBe(true);
    expect(await heard(video)).toBeCloseTo(-16, 0);
    expect(await loudenVideo(video, -16)).toBe(false);
  }, 30_000);
});
