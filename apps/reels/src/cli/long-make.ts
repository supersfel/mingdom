/**
 * Long-form knowledge video (#767): script JSON → Commons photos + calm narration → 16:9 mp4,
 * cover still and a YouTube description with chapters, sources and photo credits.
 *   pnpm --filter reels long:make <script.json> [outDir] [--draft]
 */
import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import {
  chapterStarts,
  checkLong,
  description,
  LONG_RATE,
  linesOf,
  picturesOf,
  scenePrompt,
  type LongScript,
} from '../long/long.ts';
import { AI_CREDIT, DEFAULT_STYLE, SCENE_RATIO, sceneImage } from './long-art.ts';
import type { Photos } from '../photos.ts';
import type { Track } from '../track.ts';
import { parseBoundaries, timeline } from '../voice.ts';
import { commonsPhoto, TYPES, wiki } from './photos.ts';
import { render } from './render.ts';

/** Photos fill a full HD frame here, not a 1080px-wide short. */
const LONG_VIDEO_WIDTH = 1920;
/** 8 minutes at the shorts' crf 18 came to 769 MB. */
const CRF = 24;
const VOICE = 'ko-KR-InJoonNeural';
/** Breath between lines; a longer one before a chapter card. */
const GAP = 0.35;
const CHAPTER_PAUSE = 0.8;

const escapeXml = (s: string) =>
  s.replace(
    /[<>&'"]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!,
  );

async function photosFor(s: LongScript, dir: string): Promise<Photos> {
  await mkdir(join(dir, 'img'), { recursive: true });
  const saved = new Map<string, Photos[string]>();
  const photos: Photos = {};
  const style = s.style ?? DEFAULT_STYLE;
  for (const [ci, c] of s.chapters.entries())
    for (const [li, l] of c.lines.entries())
      for (const [k, pic] of picturesOf(l).entries()) {
        const id = pic.kind === 'photo' ? pic.title : pic.prompt;
        let p = saved.get(id);
        if (!p) {
          const file = `img/${String(saved.size).padStart(3, '0')}`;
          if (pic.kind === 'scene') {
            await copyFile(
              await sceneImage(scenePrompt(style, pic.prompt)),
              join(dir, `${file}.jpg`),
            );
            p = { file: `${file}.jpg`, credit: AI_CREDIT, ratio: SCENE_RATIO };
          } else {
            const pick = await commonsPhoto(pic.title, LONG_VIDEO_WIDTH);
            const res = await wiki(pick.url);
            const ext = TYPES[(res.headers.get('content-type') ?? '').split(';')[0]!.trim()];
            if (!res.ok || !ext)
              throw new Error(`사진을 받지 못했어요 (${res.status}): ${pic.title}`);
            await writeFile(join(dir, `${file}.${ext}`), Buffer.from(await res.arrayBuffer()));
            p = { file: `${file}.${ext}`, credit: pick.credit, ratio: pick.ratio };
          }
          saved.set(id, p);
        }
        photos[k ? `c${ci}l${li}s${k}` : `c${ci}l${li}`] = p;
      }
  return photos;
}

async function narrate(s: LongScript, dir: string): Promise<Track> {
  await mkdir(join(dir, 'voice'), { recursive: true });
  const tts = new MsEdgeTTS();
  await tts.setMetadata(VOICE, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {
    wordBoundaryEnabled: true,
  });
  const lines = linesOf(s);
  const clips: Track['clips'] = [];
  const lengths: number[] = [];
  try {
    for (const [i, l] of lines.entries()) {
      const tmp = join(dir, 'voice', `tmp-${i}`);
      await mkdir(tmp, { recursive: true });
      const r = await tts.toFile(tmp, escapeXml(l.text), { rate: LONG_RATE });
      const file = `voice/${String(i).padStart(3, '0')}.mp3`;
      await rename(r.audioFilePath, join(dir, file));
      const words = r.metadataFilePath
        ? parseBoundaries(JSON.parse(await readFile(r.metadataFilePath, 'utf8')))
        : [];
      await rm(tmp, { recursive: true, force: true });
      const nextIsChapter = /^c\d+$/.test(lines[i + 1]?.key ?? '');
      // A chapter title stays on screen a little longer than it takes to say.
      const hold = /^c\d+$/.test(l.key) ? 1.2 : 0;
      lengths.push((words.at(-1)?.end ?? 1) + hold + (nextIsChapter ? CHAPTER_PAUSE : 0));
      clips.push({ key: l.key, file, words, start: 0, end: 0 });
    }
  } finally {
    tts.close();
  }
  const placed = timeline(lengths, GAP);
  placed.forEach((p, i) => Object.assign(clips[i]!, p));
  return { clips, duration: (placed.at(-1)?.end ?? 0) + 1.5 };
}

/** `draft` skips the length/chapter/source minimums, to try the look on a short sample. */
export async function makeLong(s: LongScript, dir: string, opts: { draft?: boolean } = {}) {
  const errs = checkLong(s).filter((e) => !opts.draft || !/^(길이가|챕터가|참고 자료가)/.test(e));
  if (errs.length) throw new Error(`롱폼 대본 오류: ${errs.join(' / ')}`);
  await mkdir(dir, { recursive: true });
  const photos = await photosFor(s, dir);
  const track = await narrate(s, dir);
  const out = join(dir, 'long.mp4');
  const thumb = { file: join(dir, 'thumb.jpg'), at: 1 };
  await render('Long', out, { script: s, track, photos }, dir, thumb, CRF);
  const credits = [...new Set(Object.values(photos).map((p) => p.credit))].filter(
    (c) => c !== AI_CREDIT,
  );
  const desc = description(s, chapterStarts(track.clips, s), credits);
  await writeFile(join(dir, 'description.txt'), desc);
  // long:upload checks the video was made from the script as it is now.
  await writeFile(join(dir, 'script.json'), JSON.stringify(s));
  return { out, minutes: track.duration / 60, desc };
}

if (process.argv[1]?.endsWith('long-make.ts')) {
  const file = process.argv[2];
  if (!file) throw new Error('사용법: long:make <script.json> [outDir]');
  const s = JSON.parse(await readFile(file, 'utf8')) as LongScript;
  const rest = process.argv.slice(3).filter((a) => !a.startsWith('--'));
  const r = await makeLong(s, resolve(rest[0] ?? 'out/long'), {
    draft: process.argv.includes('--draft'),
  });
  console.log(`${r.out} (${r.minutes.toFixed(1)}분)`);
}
