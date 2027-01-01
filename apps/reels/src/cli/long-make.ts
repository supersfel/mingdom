/**
 * Long-form knowledge video (#767): script JSON → Commons photos + calm narration → 16:9 mp4,
 * cover still and a YouTube description with chapters, sources and photo credits.
 *   pnpm --filter reels long:make <script.json> [outDir] [--draft] [--look] [--shots] [--thumb] [--at 0,2.5,5]
 */
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import type { MsEdgeTTS } from 'msedge-tts';
import {
  chapterStarts,
  checkLong,
  description,
  LONG_RATE,
  linesOf,
  originNotes,
  repeatErrors,
  scenePrompt,
  shotsOf,
  WORLD,
  type LongScript,
} from '../long/long.ts';
import { COVER_READY, thumbSecond } from '../long/cover.ts';
import { shotTimes } from '../long/shot-times.ts';
import { withBed } from './bed.ts';
import { needRoom } from './disk.ts';
import { AI_CREDIT, DEFAULT_STYLE, SCENE_RATIO, sceneImage } from './long-art.ts';
import { coverClash } from '../long/cover.ts';
import { eachLimit, keep, lazyEach, noteKept } from '../long/keep.ts';
import { paceNote } from '../long/pace.ts';
import { longMetadata } from '../long/upload.ts';
import type { Photos } from '../photos.ts';
import type { Renewing } from '../renewing.ts';
import type { Track } from '../track.ts';
import { parseBoundaries, timeline } from '../voice.ts';
import { commonsPhoto, TYPES, wiki } from './photos.ts';
import { ridgeCredits } from '../long/ridge.ts';
import { mapCredits, regionCharts } from '../long/roads.ts';
import { regionData, type RegionData } from './long-map.ts';
import { sheets } from './long-sheets.ts';
import { render, stills, thumbnail } from './render.ts';
import { voiceLine } from './speak.ts';

/** Photos fill a full HD frame here, not a 1080px-wide short. */
const LONG_VIDEO_WIDTH = 1920;
/** 8 minutes at the shorts' crf 18 came to 769 MB. */
const CRF = 24;
const VOICE = 'ko-KR-InJoonNeural';
/** Breath between lines; a longer one before a chapter card. */
/** Between lines: a breath, not a pause (#887, the benchmarks run 6.9~7.1 syllables a second). */
const GAP = 0.12;
const CHAPTER_PAUSE = 0.4;
/** Voice connections open at once. */
const SPEAKERS = 3;
/** Photos and voice clips kept between runs. */
const KEPT = join(homedir(), '.mingdom', 'long-kept');
/** Raise when the licence or credit rules in commons.ts change, so kept photos are checked again. */
const PHOTO_RULES = 1;

const escapeXml = (s: string) =>
  s.replace(
    /[<>&'"]/g,
    (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!,
  );

/** Satellite crops and outlines for every region chart (#789), keyed like the lines. */
async function regionsFor(s: LongScript, dir: string): Promise<Record<string, RegionData>> {
  const out: Record<string, RegionData> = {};
  if (s.cover?.map) {
    await mkdir(join(dir, 'img'), { recursive: true });
    out.hook = await regionData(s.cover.map, dir, 'img/map-hook.jpg');
    const clash = coverClash(out.hook.areas, s.cover.at);
    if (clash) throw new Error(clash);
  }
  for (const [ci, c] of s.chapters.entries())
    for (const [li, l] of c.lines.entries())
      if (l.chart?.kind === 'region') {
        const key = `c${ci}l${li}`;
        await mkdir(join(dir, 'img'), { recursive: true });
        out[key] = await regionData(l.chart, dir, `img/map-${key}.jpg`);
      }
  return out;
}

const keptKey = (image: string, width: number) => `${PHOTO_RULES}|${width}|${image}`;

/** Corrects the credit of a kept photo without downloading it again (#950). */
export const recredit = (image: string, credit: string, width = LONG_VIDEO_WIDTH) =>
  noteKept<{ credit: string }>(join(KEPT, 'photo'), keptKey(image, width), { credit });

/** A checked Commons photo at this width, downloaded once and kept. */
export const keptPhoto = (image: string, width = LONG_VIDEO_WIDTH) =>
  keep(join(KEPT, 'photo'), keptKey(image, width), async () => {
    const pick = await commonsPhoto(image, width);
    const res = await wiki(pick.url);
    const ext = TYPES[(res.headers.get('content-type') ?? '').split(';')[0]!.trim()];
    if (!res.ok || !ext) throw new Error(`사진을 받지 못했어요 (${res.status}): ${image}`);
    return {
      data: Buffer.from(await res.arrayBuffer()),
      ext,
      meta: { credit: pick.credit, ratio: pick.ratio },
    };
  });

async function photosFor(s: LongScript, dir: string): Promise<Photos> {
  await mkdir(join(dir, 'img'), { recursive: true });
  const saved = new Map<string, Photos[string]>();
  const photos: Photos = {};
  const style = s.style ?? DEFAULT_STYLE;
  const maps = s.chapters.some((c) => c.lines.some((l) => l.chart?.kind === 'map'));
  const world = { key: WORLD.key, kind: 'photo' as const, image: WORLD.image };
  const cover = s.cover?.photo && { key: 'cover', kind: 'photo' as const, image: s.cover.photo };
  for (const { key, kind, image } of [
    ...shotsOf(s),
    ...(maps ? [world] : []),
    ...(cover ? [cover] : []),
  ]) {
    let p = saved.get(image);
    if (!p) {
      const file = `img/${String(saved.size).padStart(3, '0')}`;
      if (kind === 'scene') {
        await copyFile(await sceneImage(scenePrompt(style, image)), join(dir, `${file}.jpg`));
        p = { file: `${file}.jpg`, credit: AI_CREDIT, ratio: SCENE_RATIO };
      } else {
        const width = key === WORLD.key ? WORLD.width : LONG_VIDEO_WIDTH;
        const kept = await keptPhoto(image, width);
        await copyFile(kept.file, join(dir, `${file}.${kept.ext}`));
        p = { file: `${file}.${kept.ext}`, ...kept.meta };
      }
      saved.set(image, p);
    }
    photos[key] = p;
  }
  return photos;
}

/** One line read aloud, kept by what is said and how. */
async function speak(tts: Renewing<MsEdgeTTS>, text: string, tmp: string, rate: string) {
  return keep(join(KEPT, 'voice'), `${VOICE}|${rate}|${text}`, async () => {
    const made = await tts.run(async (voice, attempt) => {
      const into = join(tmp, String(attempt));
      await mkdir(into, { recursive: true });
      const r = await voice.toFile(into, escapeXml(text), { rate });
      const words = r.metadataFilePath
        ? parseBoundaries(JSON.parse(await readFile(r.metadataFilePath, 'utf8')))
        : [];
      const data = await readFile(r.audioFilePath);
      if (!data.length || !words.length) throw new Error(`음성을 만들지 못했어요: ${text}`);
      return { data, ext: 'mp3', meta: { words } };
    });
    await rm(tmp, { recursive: true, force: true });
    return made;
  });
}

/** Reads the lines aloud, a few at a time. `hold(i)` is extra silence after line i. */
export async function voiceClips(
  lines: { key: string; text: string }[],
  dir: string,
  opts: { rate: string; gap: number; hold?: (i: number) => number },
): Promise<Track> {
  await mkdir(join(dir, 'voice'), { recursive: true });
  // One connection per worker, opened only when a line is not kept yet.
  const speakers = lazyEach(async () => voiceLine(VOICE));
  const lengths: number[] = [];
  let clips: Track['clips'];
  try {
    clips = await eachLimit(lines, SPEAKERS, async (l, i, w) => {
      const kept = await speak(
        await speakers.get(w),
        l.text,
        join(dir, 'voice', `tmp-${i}`),
        opts.rate,
      );
      const file = `voice/${String(i).padStart(3, '0')}.mp3`;
      await copyFile(kept.file, join(dir, file));
      const { words } = kept.meta;
      lengths[i] = words.at(-1)!.end + (opts.hold?.(i) ?? 0);
      return { key: l.key, file, words, start: 0, end: 0 };
    });
  } finally {
    for (const tts of await speakers.opened()) tts.close();
  }
  const placed = timeline(lengths, opts.gap);
  placed.forEach((p, i) => Object.assign(clips[i]!, p));
  return { clips, duration: (placed.at(-1)?.end ?? 0) + 1.5 };
}

function narrate(s: LongScript, dir: string): Promise<Track> {
  const lines = linesOf(s);
  const chapter = (i: number) => /^c\d+$/.test(lines[i]?.key ?? '');
  // A chapter title stays on screen a little longer than it takes to say.
  const hold = (i: number) => (chapter(i) ? 1.2 : 0) + (chapter(i + 1) ? CHAPTER_PAUSE : 0);
  return voiceClips(lines, dir, { rate: LONG_RATE, gap: GAP, hold });
}

/** Frames `look` saves: enough to see most scenes and every map and chart. */
const LOOKS = 24;

/**
 * `draft` skips the length/chapter/source minimums, to try the look on a short sample.
 * `look` saves still frames instead of the half-hour render, to check pictures first; `at` picks the seconds
 * and `shots` takes one per picture and puts them on sheets (shots-1.jpg …). `thumb` draws only thumb.jpg again.
 */
export async function makeLong(
  s: LongScript,
  dir: string,
  opts: { draft?: boolean; look?: boolean; shots?: boolean; at?: number[]; thumb?: boolean } = {},
) {
  const errs = [...checkLong(s), ...repeatErrors(s)].filter(
    (e) => !opts.draft || !/^(길이가|챕터가|참고 자료가|\d+단계)/.test(e),
  );
  if (errs.length) throw new Error(`롱폼 대본 오류: ${errs.join(' / ')}`);
  for (const note of originNotes(s)) console.log(note);
  const framesOnly = opts.look || opts.shots || opts.at;
  if (!framesOnly && !opts.thumb) await needRoom(dir);
  await mkdir(dir, { recursive: true });
  // The maps first: a cover that hides its country fails before anything is downloaded.
  const regions = await regionsFor(s, dir);
  const photos = await photosFor(s, dir);
  const track = await narrate(s, dir);
  const credits = [...new Set(Object.values(photos).map((p) => p.credit))].filter(
    (c) => c !== AI_CREDIT,
  );
  const desc = [
    description(s, chapterStarts(track.clips, s), credits),
    ...(Object.keys(regions).length ? ['', ...mapCredits(regionCharts(s))] : []),
    ...ridgeCredits(s),
  ].join('\n');
  // Too long for YouTube is known before the ten-minute render, not at upload time (#823).
  if (!opts.draft) longMetadata(s, desc);
  if (framesOnly) {
    const charts = s.chapters.flatMap((c, ci) =>
      c.lines.flatMap((l, li) => (l.chart ? [`c${ci}l${li}`] : [])),
    );
    const at =
      opts.at?.filter((x) => x >= 0 && x < track.duration) ??
      (opts.shots ? [...(s.cover ? [COVER_READY] : []), ...shotTimes(s, track.clips)] : null) ??
      [
        ...(s.cover ? [1, 2, Math.ceil(COVER_READY), 7] : []),
        ...Array.from({ length: LOOKS }, (_, i) => (track.duration * (i + 0.5)) / LOOKS),
        ...track.clips
          .filter((c) => charts.includes(c.key))
          .map((c) => Math.max(c.start, c.end - 1)),
      ].map((x) => Math.round(x));
    const files = await stills(
      'Long',
      dir,
      [...new Set(at)],
      { script: s, track, photos, regions },
      dir,
    );
    const made = opts.shots
      ? await sheets(
          files.map((image, i) => ({ image, label: `${[...new Set(at)][i]}` })),
          join(dir, 'shots'),
        )
      : [];
    const out = [`${files.length}장: ${dir}`, ...made].join('\n');
    return { out, minutes: track.duration / 60, desc: '' };
  }
  const thumb = {
    file: join(dir, 'thumb.jpg'),
    at: thumbSecond(s.cover, track.clips[0]!.end),
    // The cover's thumbnail goes without subtitles.
    props: s.cover ? { still: true } : {},
    // 1280×720, the size YouTube asks for.
    scale: 2 / 3,
  };
  if (opts.thumb) {
    const out = await thumbnail('Long', { script: s, track, photos, regions }, dir, thumb);
    return { out, minutes: track.duration / 60, desc: '' };
  }
  const out = join(dir, 'long.mp4');
  await render('Long', out, { script: s, track, photos, regions }, dir, thumb, CRF);
  await withBed(out);
  await writeFile(join(dir, 'description.txt'), desc);
  // long:upload checks the video was made from the script as it is now.
  await writeFile(join(dir, 'script.json'), JSON.stringify(s));
  const said = linesOf(s).map((l) => l.text);
  return {
    out,
    minutes: track.duration / 60,
    desc,
    pace: paceNote(said.join(' '), track.duration),
  };
}

if (process.argv[1]?.endsWith('long-make.ts')) {
  const file = process.argv[2];
  if (!file) throw new Error('사용법: long:make <script.json> [outDir]');
  const s = JSON.parse(await readFile(file, 'utf8')) as LongScript;
  const args = process.argv.slice(3);
  const k = args.indexOf('--at');
  const at = k < 0 ? undefined : args.splice(k, 2)[1]?.split(',').map(Number);
  if (k >= 0 && !at?.every(Number.isFinite)) throw new Error('--at 뒤에는 초를 적어요 (0,2.5,5)');
  const rest = args.filter((a) => !a.startsWith('--'));
  const r = await makeLong(s, resolve(rest[0] ?? 'out/long'), {
    draft: process.argv.includes('--draft'),
    look: process.argv.includes('--look'),
    shots: process.argv.includes('--shots'),
    thumb: process.argv.includes('--thumb'),
    ...(at && { at }),
  });
  console.log(`${r.out} (${r.minutes.toFixed(1)}분)${'pace' in r ? ` · ${r.pace}` : ''}`);
}
