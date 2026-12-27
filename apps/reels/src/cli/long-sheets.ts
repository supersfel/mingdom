/**
 * Many small scenes on one picture, so a whole episode is looked over by eye in a few files (#922).
 *   pnpm --filter reels long:sheets out/long-ahn    finished long.mp4 → check-1.jpg, check-2.jpg …
 * `long:make --shots` writes shots-1.jpg … the same way, before the render.
 */
import { rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { eachLimit } from '../long/keep.ts';

/** Small enough for one look, large enough to read a subtitle. */
const CELL = { w: 330, h: 186, cols: 6, rows: 6 } as const;
export const PER_SHEET = CELL.cols * CELL.rows;
/** Pictures decoded at once; ffmpeg seeks are light but a render may be running next to this. */
const AT_ONCE = 4;

export interface Scene {
  image: string;
  /** Shown in the corner: the second it is from. */
  label: string;
}

/** Seconds of a finished video to look at: the first minute decides, so it is looked at closely. */
export function checkTimes(duration: number): number[] {
  const at: number[] = [];
  for (let t = 0.5; t < Math.min(60, duration); t += 2.5) at.push(t);
  for (let t = 60; t < duration - 1; t += 8) at.push(t);
  if (duration > 61) at.push(Math.floor(duration - 1));
  return [...new Set(at)];
}

/** Writes `<prefix>-1.jpg`, `<prefix>-2.jpg` … and returns them. */
export async function sheets(scenes: Scene[], prefix: string): Promise<string[]> {
  if (!scenes.length) return [];
  const { default: sharp } = await import('sharp');
  const files: string[] = [];
  for (let from = 0; from < scenes.length; from += PER_SHEET) {
    const part = scenes.slice(from, from + PER_SHEET);
    const cells = await eachLimit(part, AT_ONCE, async ({ image, label }, i) => ({
      input: await sharp(image)
        .resize(CELL.w, CELL.h)
        .composite([{ input: tag(label), left: 0, top: 0 }])
        .toBuffer(),
      left: (i % CELL.cols) * CELL.w,
      top: Math.floor(i / CELL.cols) * CELL.h,
    }));
    const file = `${prefix}-${files.length + 1}.jpg`;
    await sharp({
      create: {
        width: CELL.cols * CELL.w,
        height: Math.ceil(part.length / CELL.cols) * CELL.h,
        channels: 3,
        background: '#000',
      },
    })
      .composite(cells)
      .jpeg({ quality: 82 })
      .toFile(file);
    files.push(file);
  }
  return files;
}

const tag = (label: string) =>
  Buffer.from(
    `<svg width="60" height="18"><rect width="60" height="18"/><text x="3" y="14" font-size="14" fill="#ff0">${label}</text></svg>`,
  );

/** The finished video's scenes on sheets. */
async function checkVideo(dir: string): Promise<string[]> {
  const { RenderInternals, getVideoMetadata } = await import('@remotion/renderer');
  const video = join(dir, 'long.mp4');
  const { durationInSeconds } = await getVideoMetadata(video);
  if (!durationInSeconds) throw new Error(`영상 길이를 읽지 못했어요: ${video}`);
  const scenes = await eachLimit(checkTimes(durationInSeconds), AT_ONCE, async (t) => {
    const image = join(dir, `check-${t}.png`);
    await RenderInternals.callFf({
      bin: 'ffmpeg',
      args: ['-y', '-ss', `${t}`, '-i', video, '-frames:v', '1', '-vf', 'scale=660:-2', image],
      indent: false,
      logLevel: 'error',
      binariesDirectory: null,
      cancelSignal: undefined,
    });
    return { image, label: `${t}` };
  });
  try {
    return await sheets(scenes, join(dir, 'check'));
  } finally {
    await Promise.all(scenes.map((s) => rm(s.image, { force: true })));
  }
}

if (process.argv[1]?.endsWith('long-sheets.ts')) {
  const dir = process.argv[2];
  if (!dir) throw new Error('사용법: long:sheets <long.mp4가 있는 폴더>');
  // ffmpeg runs from its own folder, so it needs the full path.
  for (const f of await checkVideo(resolve(dir))) console.log(f);
}
