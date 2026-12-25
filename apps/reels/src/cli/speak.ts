import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import { PACE, paceOf, rateFor } from '../theme.ts';
import { join } from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import type { Script } from '../script.ts';
import type { Track } from '../track.ts';
import { parseBoundaries, segmentsOf, timeline, type Segment, type Word } from '../voice.ts';

export const VOICES = { female: 'ko-KR-SunHiNeural', male: 'ko-KR-InJoonNeural' } as const;

const escapeXml = (s: string) =>
  s.replace(
    /[<>&'"]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!,
  );

interface Clip {
  key: string;
  file: string;
  words: Word[];
  length: number;
}

/** Reads the segments one by one into `<dir>/voice/NN.mp3`, not yet placed on a clock. */
export async function speakSegments(
  segs: Segment[],
  dir: string,
  opts: { voice: keyof typeof VOICES; rate: (key: string) => string; tail: number },
): Promise<Clip[]> {
  const out = join(dir, 'voice');
  await mkdir(out, { recursive: true });
  const tts = new MsEdgeTTS();
  await tts.setMetadata(VOICES[opts.voice], OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {
    wordBoundaryEnabled: true,
  });
  const clips: Clip[] = [];
  try {
    for (const [i, seg] of segs.entries()) {
      const tmp = join(out, `tmp-${i}`);
      await mkdir(tmp, { recursive: true });
      const r = await tts.toFile(tmp, escapeXml(seg.text), { rate: opts.rate(seg.key) });
      const file = `voice/${String(i).padStart(2, '0')}.mp3`;
      await rename(r.audioFilePath, join(dir, file));
      const words = r.metadataFilePath
        ? parseBoundaries(JSON.parse(await readFile(r.metadataFilePath, 'utf8')))
        : [];
      // The clip ends a beat after its last word (the voice trails off a little).
      const length = (words.at(-1)?.end ?? 1) + opts.tail;
      clips.push({ key: seg.key, file, words, length });
      await rm(tmp, { recursive: true, force: true });
    }
  } finally {
    tts.close();
  }
  return clips;
}

/** Reads every segment of a reel aloud and returns their timing on the reel. */
export async function speak(
  script: Script,
  dir: string,
  opts: { voice?: keyof typeof VOICES; rate?: string } = {},
): Promise<Track> {
  const pace = paceOf(script.format);
  const clips = await speakSegments(segmentsOf(script), dir, {
    voice: opts.voice ?? pace.voice,
    rate: (key) => opts.rate ?? rateFor(key, script.format),
    tail: pace.tail,
  });
  const placed = timeline(
    clips.map((c) => c.length),
    PACE.gap,
  );
  return {
    clips: clips.map((c, i) => ({ key: c.key, file: c.file, words: c.words, ...placed[i]! })),
    duration: (placed.at(-1)?.end ?? 0) + PACE.end,
  };
}
