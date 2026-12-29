/**
 * Lays quiet background music under a finished video (#1018), without rendering it again:
 *   pnpm --filter reels bed out/long-pearl/long.mp4
 * It also raises the sound to the loudness YouTube plays at (#1041, src/loudness.ts).
 * New reels, long-form and teasers get it by themselves. The picture is copied as it is, the voice
 * track is kept next to the video (<name>-voice.aac), and what was already done to a video is skipped.
 */
import { RenderInternals } from '@remotion/renderer';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { BED_RATE, mixBed, readPcm, wavHeader } from '../bed.ts';
import { louden, MUSIC_TARGET, TARGET } from '../loudness.ts';

const CHANNELS = 2;
/** Written into the file, so the marks travel with it. Videos from before #1041 have only BED. */
const BED = 'reels-bed';
const LOUD = 'reels-loud';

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

const marksOf = (video: string) =>
  ff('ffprobe', ['-v', 'error', '-show_entries', 'format_tags', video]);

/** Reworks the sound of a finished video in place. The picture is copied as it is. */
async function remix(
  video: string,
  marks: string[],
  change: (pcm: Int16Array) => Int16Array,
  keepVoice = false,
): Promise<void> {
  const base = video.replace(/\.mp4$/, '');
  const [wav, made] = [`${base}-bed.wav`, `${base}-bed.mp4`];
  const quiet = ['-y', '-v', 'error'];
  try {
    if (keepVoice)
      await ff('ffmpeg', [...quiet, '-i', video, '-vn', '-c:a', 'copy', `${base}-voice.aac`]);
    const pcm16 = ['-c:a', 'pcm_s16le', '-ar', `${BED_RATE}`, '-ac', `${CHANNELS}`];
    await ff('ffmpeg', [...quiet, '-i', video, '-vn', ...pcm16, wav]);
    const pcm = change(readPcm(await readFile(wav)));
    const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    await writeFile(wav, [wavHeader(bytes.length, CHANNELS), bytes]);
    await ff('ffmpeg', [
      ...quiet,
      ...['-i', video, '-i', wav, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy'],
      ...['-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart'],
      ...['-metadata', `comment=${marks.join(' ')}`, made],
    ]);
    // Only a finished file takes the video's place.
    await rename(made, video);
  } finally {
    await Promise.all([rm(wav, { force: true }), rm(made, { force: true })]);
  }
}

/** Music under the voice and the right loudness, whichever is missing. False when both are there. */
export async function addBed(file: string): Promise<boolean> {
  // ffmpeg runs from its own folder, so it needs the full path.
  const video = resolve(file);
  const done = await marksOf(video);
  const [bed, loud] = [done.includes(BED), done.includes(LOUD)];
  if (bed && loud) return false;
  await remix(
    video,
    [BED, LOUD],
    (pcm) => {
      const mixed = bed ? pcm : mixBed(pcm, CHANNELS);
      return loud ? mixed : louden(mixed, CHANNELS, TARGET);
    },
    !bed,
  );
  return true;
}

/** Only the loudness, for videos that bring their own music (sims). False when already done. */
export async function loudenVideo(file: string, target = MUSIC_TARGET): Promise<boolean> {
  const video = resolve(file);
  if ((await marksOf(video)).includes(LOUD)) return false;
  await remix(video, [LOUD], (pcm) => louden(pcm, CHANNELS, target));
  return true;
}

/** For the automatic runs: a video that stays as it was still goes out, but the log says so. */
export async function withBed(video: string): Promise<void> {
  await addBed(video).catch((e: Error) =>
    console.warn(`배경음악과 소리 크기를 못 맞춰 그대로 나가요: ${e.message}`),
  );
}

export async function withLoudness(video: string): Promise<void> {
  await loudenVideo(video).catch((e: Error) =>
    console.warn(`소리 크기를 못 맞춰 그대로 나가요: ${e.message}`),
  );
}

if (process.argv[1]?.endsWith('bed.ts')) {
  const files = process.argv.slice(2);
  if (!files.length) throw new Error('사용법: bed <영상.mp4> …');
  for (const f of files)
    console.log(
      `${f}: ${(await addBed(f)) ? '배경음악과 소리 크기를 맞췄어요' : '이미 맞춰져 있어요'}`,
    );
}
