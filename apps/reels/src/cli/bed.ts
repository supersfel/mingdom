/**
 * Lays quiet background music under a finished video (#1018), without rendering it again:
 *   pnpm --filter reels bed out/long-pearl/long.mp4
 * New reels, long-form and teasers get it by themselves. The picture is copied as it is, the voice
 * track is kept next to the video (<name>-voice.aac), and a video that already has music is skipped.
 */
import { RenderInternals } from '@remotion/renderer';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BED_RATE, mixBed, readPcm, wavHeader } from '../bed.ts';

const CHANNELS = 2;
/** Written into the file, so the mark travels with it. */
const MARK = 'reels-bed';

async function ff(bin: 'ffmpeg' | 'ffprobe', args: string[]): Promise<string> {
  const { stdout } = await RenderInternals.callFf({
    bin,
    args,
    indent: false,
    logLevel: 'error',
    binariesDirectory: null,
    cancelSignal: undefined,
  });
  return String(stdout);
}

const hasBed = async (video: string) =>
  (await ff('ffprobe', ['-v', 'error', '-show_entries', 'format_tags', video])).includes(MARK);

/** True when music was added, false when it was already there. */
export async function addBed(file: string): Promise<boolean> {
  // ffmpeg runs from its own folder, so it needs the full path.
  const video = resolve(file);
  if (await hasBed(video)) return false;
  const base = video.replace(/\.mp4$/, '');
  const [wav, made] = [`${base}-bed.wav`, `${base}-bed.mp4`];
  const quiet = ['-y', '-v', 'error'];
  try {
    await ff('ffmpeg', [...quiet, '-i', video, '-vn', '-c:a', 'copy', `${base}-voice.aac`]);
    const pcm16 = ['-c:a', 'pcm_s16le', '-ar', `${BED_RATE}`, '-ac', `${CHANNELS}`];
    await ff('ffmpeg', [...quiet, '-i', video, '-vn', ...pcm16, wav]);
    const pcm = mixBed(readPcm(await readFile(wav)), CHANNELS);
    const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    await writeFile(wav, [wavHeader(bytes.length, CHANNELS), bytes]);
    await ff('ffmpeg', [
      ...quiet,
      ...['-i', video, '-i', wav, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy'],
      ...['-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart'],
      ...['-metadata', `comment=${MARK}`, made],
    ]);
    // Only a finished file takes the video's place.
    await rename(made, video);
    return true;
  } finally {
    await Promise.all([rm(wav, { force: true }), rm(made, { force: true })]);
  }
}

/** For the automatic runs: a video without music still goes out, but the log says so. */
export async function withBed(video: string): Promise<void> {
  await addBed(video).catch((e: Error) =>
    console.warn(`배경음악을 못 깔아 목소리만 나가요: ${e.message}`),
  );
}

if (process.argv[1]?.endsWith('bed.ts')) {
  const files = process.argv.slice(2);
  if (!files.length) throw new Error('사용법: bed <영상.mp4> …');
  for (const f of files)
    console.log(`${f}: ${(await addBed(f)) ? '배경음악을 깔았어요' : '이미 깔려 있어요'}`);
}
