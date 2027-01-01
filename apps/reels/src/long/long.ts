/**
 * Long-form knowledge videos (#767): 8~15 minute horizontal explainers with real sources, like the
 * "왜 ~일까?" channels. A script is a hook, chapters of narrated lines (each over a Wikimedia
 * Commons photo named exactly, so no wrong picture slips in) and the sources the facts came from.
 */
import { coverError, type LongCover } from './cover.ts';
import { draftError, type DraftChart } from './draft.ts';
import { holesError, type HolesChart } from './holes.ts';
import { keypadError, type KeypadChart } from './keypad.ts';
import { ridgeError, type RidgeChart } from './ridge.ts';
import { tableError, type TableChart } from './table.ts';
import { ladderErrors, type Ladder } from './ladder.ts';
import { markError, SPOT, type PhotoMark } from './mark.ts';

export interface MapStop {
  name: string;
  lat: number;
  lon: number;
}

/** A number, bars or a timeline over the line's dimmed picture, or a map with the way between places. */
export type LongChart =
  | { kind: 'number'; value: string; label: string }
  | { kind: 'bars'; title: string; items: { label: string; value: number; text: string }[] }
  | { kind: 'timeline'; items: { when: string; what: string }[]; at: number }
  | { kind: 'map'; stops: MapStop[] }
  | HolesChart
  | DraftChart
  | KeypadChart
  | TableChart
  | RidgeChart
  | RegionChart;

const ROAD_COLORS = ['new', 'old', 'plan'] as const;
export type RoadColor = (typeof ROAD_COLORS)[number];

/**
 * A satellite map of a region (#789): what the well-doing channels show instead of AI pictures.
 * Areas are ISO3 countries ("AUS") or their states ("AUS:Western Australia", geoBoundaries names).
 */
export interface RegionChart {
  kind: 'region';
  /** Center and width in degrees; else the box around the areas and pins. */
  view?: { lat: number; lon: number; span: number };
  areas?: string[];
  /** Where to lay South Korea, true to size ("남한이 25개 들어가요"). */
  korea?: { lat: number; lon: number };
  pins?: MapStop[];
  /** A measured line between two places, e.g. 2,300 km. */
  line?: { from: MapStop; to: MapStop; label: string };
  /** Mountains instead of the satellite picture (#1060): for stories about roads and passes. */
  terrain?: boolean;
  /** Real roads, drawn from the west: names of files in long/roads (made by `long:road`). A "plan" is dashed. */
  roads?: { file: string; color?: RoadColor }[];
  /** A short caption on the map ("왜 이렇게 비어 있을까요?"). */
  label?: string;
  /** A big number over the first area ("300만 명"). */
  value?: string;
}

export interface LongPicture {
  /** Exact Commons file title, e.g. "File:Water deer.jpg" — for real people, places and things. */
  image: string;
  /** What the picture really shows when it is only an illustration ("자료 사진 · 독일 뮌헨"). */
  where?: string;
  /** The part that must stay in the frame, "50% 0%" for the top (#831): faces were cut off by the zoom. */
  at?: string;
  /** A circle and a name on the part being talked about (#1093). */
  mark?: PhotoMark;
}

export interface LongLine extends Partial<LongPicture> {
  /** What the narrator says. */
  say: string;
  /** An AI-drawn scene (English prompt, #780): the default picture for long-form. */
  scene?: string;
  /** Several AI scenes for one line, shown one after another (a cut every few seconds). */
  shots?: string[];
  /** Commons photos after those, sharing the line's time evenly with them (#779). */
  cuts?: LongPicture[];
  /** Optional short on-screen note (a number, a name) over the picture. */
  note?: string;
  chart?: LongChart;
  /** A few words thrown big across the middle of the screen as the line starts (#887, "나여 운영자"). */
  punch?: string;
  /** Words of `say` the punch waits for (#823), so it never gives the answer away before the voice does. */
  punchAt?: string;
  /** The ladder step this line reaches (#817); it holds until the next one. */
  step?: number;
}

export interface LongChapter {
  title: string;
  lines: LongLine[];
}

export interface LongScript {
  /** Video title (a question works best). */
  title: string;
  /** The first sentence: why keep watching. */
  hook: string;
  /** The question viewers answer in the comments; first line of the description (#821). */
  ask?: string;
  chapters: LongChapter[];
  sources: { title: string; url: string }[];
  /** The look of every AI scene in this episode (#780), e.g. "Cinematic digital painting, warm light". */
  style?: string;
  /** The first screen and thumbnail: a map with a big number (#800). */
  cover?: LongCover;
  /** A thought experiment pushed step by step to the end (#817, ADR 0012). */
  ladder?: Ladder;
}

/** The equirectangular satellite world under every map (NASA, public domain). */
export const WORLD = {
  key: 'world',
  image: 'File:Whole world - land and oceans.jpg',
  width: 8192,
} as const;

/**
 * Narration speed for long-form (Edge TTS rate). At +40% nine finished episodes ran 5.5~6.0
 * syllables a second over their whole length; +55% reads the same lines 1.106 times faster (#897).
 */
export const LONG_RATE = '+55%';
/** Letters per second over a whole episode at LONG_RATE, gauges included: 0.2~0.8 minutes short of real. */
export const LONG_SYLLABLES_PER_SECOND = 6.6;
export const LONG_LIMITS = { minMinutes: 8, maxMinutes: 16, minChapters: 4, minSources: 3 };

const syllables = (s: string) => s.replace(/[\s.,!?·~"'()…-]/g, '').length;

export function estimateMinutes(s: LongScript): number {
  return linesOf(s).reduce((n, l) => n + syllables(l.text), 0) / LONG_SYLLABLES_PER_SECOND / 60;
}

const text = (x: unknown): boolean => typeof x === 'string' && x.trim().length > 0;

/** Why a region map cannot be drawn, or null. */
export function regionError(c: Record<string, unknown>): string | null {
  const on = (v: unknown, max: number) => typeof v === 'number' && Math.abs(v) <= max;
  const place = (p: unknown) => {
    const q = (p ?? {}) as Record<string, unknown>;
    return on(q.lat, 90) && on(q.lon, 180);
  };
  const areas = (Array.isArray(c.areas) ? c.areas : []) as unknown[];
  const pins = (Array.isArray(c.pins) ? c.pins : []) as Record<string, unknown>[];
  const v = c.view as Record<string, unknown> | undefined;
  const line = c.line as Record<string, unknown> | undefined;
  const roads = (Array.isArray(c.roads) ? c.roads : []) as Record<string, unknown>[];
  // A file name only: the script must not reach outside long/roads.
  if (
    !roads.every(
      (r) =>
        /^[a-z0-9-]+$/.test(String(r?.file)) &&
        (r.color === undefined || ROAD_COLORS.includes(r.color as RoadColor)),
    )
  )
    return 'roads에는 long/roads의 파일 이름(영어 소문자)과 color "new"·"old"·"plan"만 써요';
  const ok =
    (v ? place(v) && Number(v.span) > 0 && Number(v.span) <= 360 : areas.length || pins.length) &&
    areas.every((a) => typeof a === 'string' && /^[A-Z]{3}(:.+)?$/.test(a)) &&
    pins.every((p) => text(p?.name) && place(p)) &&
    (c.korea === undefined || place(c.korea)) &&
    (line === undefined || (place(line.from) && place(line.to) && text(line.label)));
  return ok
    ? null
    : '지역 지도 chart: view 또는 areas·pins, areas는 "AUS" 또는 "AUS:주 이름", 곳마다 위도·경도';
}

/** Why a chart cannot be drawn, or null. Takes unknown: scripts are hand-written JSON. */
function chartError(x: unknown): string | null {
  const c = (x ?? {}) as Record<string, unknown>;
  const items = (Array.isArray(c.items) ? c.items : []) as Record<string, unknown>[];
  const fits = items.length >= 2 && items.length <= 5;
  if (c.kind === 'number')
    return text(c.value) && text(c.label) ? null : '숫자 chart에는 value와 label이 필요해요';
  if (c.kind === 'bars') {
    const ok = items.every((i) => text(i?.label) && text(i?.text) && Number(i?.value) >= 0);
    return fits && ok && text(c.title) && items.some((i) => Number(i.value) > 0)
      ? null
      : '막대 chart에는 제목과 값 2~5개가 필요해요';
  }
  if (c.kind === 'timeline') {
    const ok = items.every((i) => text(i?.when) && text(i?.what));
    return fits && ok && items[c.at as number] ? null : '연표 chart에는 2~5칸과 at이 필요해요';
  }
  if (c.kind === 'map') {
    const list = (Array.isArray(c.stops) ? c.stops : []) as Record<string, unknown>[];
    const on = (v: unknown, max: number) => typeof v === 'number' && Math.abs(v) <= max;
    const ok = list.every((s) => text(s?.name) && on(s?.lat, 90) && on(s?.lon, 180));
    return ok && list.length >= 2 && list.length <= 5
      ? null
      : '지도 chart에는 이름·위도·경도가 있는 곳 2~5개가 필요해요';
  }
  if (c.kind === 'holes') return holesError(c);
  if (c.kind === 'draft') return draftError(c);
  if (c.kind === 'keypad') return keypadError(c);
  if (c.kind === 'table') return tableError(c);
  if (c.kind === 'ridge') return ridgeError(c);
  if (c.kind === 'region') return regionError(c);
  return 'chart는 number·bars·timeline·map·holes·draft·keypad·table·ridge·region 중 하나예요';
}

export const PHOTO = /^File:.+\.(jpe?g|png|webp|tiff?)$/i;
/** Most extra photos of one line; more would flash by. */
const MAX_CUTS = 4;

/** What is wrong with a line's pictures. */
function pictureErrors(l: LongLine): string[] {
  if (l.chart?.kind === 'region' && !l.image) return [];
  if (!l.image && !l.scene && !l.shots?.length)
    return ['사진이 없어요 (scene·shots·image 중 하나)'];
  const cuts: unknown = l.cuts ?? [];
  if (!Array.isArray(cuts)) return ['cuts는 사진 목록이어야 해요'];
  const errs = cuts.length > MAX_CUTS ? [`cuts는 ${MAX_CUTS}장까지예요`] : [];
  if ([...(l.image ? [l] : []), ...cuts].some((p) => !PHOTO.test(p?.image ?? '')))
    errs.push('사진은 Commons 파일 이름(File:…)으로 적어요');
  if ([l, ...cuts].some((p) => p?.at !== undefined && !SPOT.test(p.at)))
    errs.push('at은 "50% 0%"처럼 0~100% 두 개로 적어요');
  const mark = [l, ...cuts].map((p) => p?.mark !== undefined && markError(p.mark)).find(Boolean);
  if (mark) errs.push(mark);
  if (l.punch && [l, ...cuts].some((p) => p?.mark))
    errs.push('mark와 punch는 같은 줄에 쓰지 않아요 (큰 글자가 이름을 덮어요)');
  return errs;
}

/** What is wrong with a script, in Korean; empty when it can be made. */
export function checkLong(s: LongScript): string[] {
  const errs: string[] = [];
  if (!s.title?.trim()) errs.push('제목이 없어요');
  if (!s.hook?.trim()) errs.push('첫 문장(hook)이 없어요');
  // #794: the cover holds the screen while the hook is read; past ~7 seconds it goes dead.
  else if (s.hook.length > HOOK_MAX)
    errs.push(
      `첫 문장(hook)이 길어요 (${s.hook.length}자, ${HOOK_MAX}자까지). 나머지는 1장 첫 줄로 옮겨 그림을 붙여요`,
    );
  const m = estimateMinutes(s);
  if (m < LONG_LIMITS.minMinutes || m > LONG_LIMITS.maxMinutes)
    errs.push(
      `길이가 약 ${m.toFixed(1)}분이에요 (${LONG_LIMITS.minMinutes}~${LONG_LIMITS.maxMinutes}분이어야 해요)`,
    );
  if (s.chapters.length < LONG_LIMITS.minChapters)
    errs.push(`챕터가 ${s.chapters.length}개예요 (${LONG_LIMITS.minChapters}개 이상)`);
  if (s.sources.length < LONG_LIMITS.minSources)
    errs.push(`참고 자료가 ${s.sources.length}개예요 (${LONG_LIMITS.minSources}개 이상)`);
  for (const src of s.sources)
    if (!/^https:\/\//.test(src.url)) errs.push(`참고 자료 주소는 https여야 해요: ${src.url}`);
  s.chapters.forEach((c, ci) =>
    c.lines.forEach((l, li) => {
      if (l.chart !== undefined) {
        const bad = chartError(l.chart);
        if (bad) errs.push(`${ci + 1}장 ${li + 1}줄: ${bad}`);
      }
      if (!l.say?.trim()) errs.push(`${ci + 1}장 ${li + 1}줄: 말할 내용이 없어요`);
      // #794: the same map on two lines in a row reads as one long still.
      const prev = c.lines[li - 1]?.chart;
      if (l.chart?.kind === 'region' && prev?.kind === 'region' && sameMap(l.chart, prev))
        errs.push(
          `${ci + 1}장 ${li + 1}줄: 앞 줄과 같은 지도예요. view를 바꾸거나 사진·숫자로 바꿔요`,
        );
      errs.push(...pictureErrors(l).map((e) => `${ci + 1}장 ${li + 1}줄: ${e}`));
      // The hook, the cover and the chapter card show this picture before the map comes in.
      if (li === 0 && l.chart?.kind === 'region' && !picturesOf(l).length)
        errs.push(`${ci + 1}장 첫 줄: 지도에도 사진(image)이 필요해요 (없으면 제목 화면이 까매요)`);
    }),
  );
  const cover = s.cover === undefined ? null : coverError(s.cover);
  if (cover) errs.push(cover);
  errs.push(...stillErrors(s));
  errs.push(...storyErrors(s));
  errs.push(...datedErrors(s));
  errs.push(...ladderErrors(s));
  errs.push(...longLineErrors(s));
  errs.push(...punchErrors(s));
  return errs;
}

/** Longest run of lines over one picture (about 15 seconds); a chart in between counts as a cut. */
const MAX_SAME = 3;

function stillErrors(s: LongScript): string[] {
  const errs: string[] = [];
  let run = 0;
  let last: string | undefined = '';
  s.chapters.forEach((c, ci) =>
    c.lines.forEach((l, li) => {
      run = l.chart ? 0 : l.image === last ? run + 1 : 1;
      const cut = l.cuts?.at?.(-1)?.image;
      if (cut) run = 1;
      last = cut ?? l.image;
      if (l.image && run === MAX_SAME + 1)
        errs.push(`${ci + 1}장 ${li + 1}줄: 같은 사진이 ${MAX_SAME}줄 넘게 이어져요`);
    }),
  );
  return errs;
}

/** Most times one picture may come up in an episode: early samples showed one photo six times (#810). */
const MAX_SHOWN = 2;

/** Pictures that keep coming back, or say two different things. Apart from `checkLong`: only a new render has to pass it. */
export function repeatErrors(s: LongScript): string[] {
  const seen = new Map<string, string[]>();
  const words = new Map<string, Set<string>>();
  for (const { image, line, where } of shotsOf(s)) {
    if (where) words.set(image, (words.get(image) ?? new Set()).add(where));
    const [, c, l] = line.match(/^c(\d+)l(\d+)$/)!;
    seen.set(image, [...(seen.get(image) ?? []), `${Number(c) + 1}장 ${Number(l) + 1}줄`]);
  }
  return [
    ...[...seen]
      .filter(([, at]) => at.length > MAX_SHOWN)
      .map(
        ([image, at]) =>
          `같은 사진이 ${at.length}번 나와요 (${MAX_SHOWN}번까지): ${image} (${at.join(', ')})`,
      ),
    ...[...words]
      .filter(([, w]) => w.size > 1)
      .map(([image, w]) => `같은 사진인데 설명(where)이 달라요: ${image} (${[...w].join(' / ')})`),
  ];
}

/** Names of photos taken in Japan. 俵 is a Japanese rice bale. */
const FROM_JAPAN =
  /[\u3041-\u3096\u30a1-\u30fa俵]|日本|(?<![a-z])(japan|tokyo|kyoto|osaka|hokkaido|nagoya|takayama|jinja|(edo|nara)(?![a-z]))/iu;
/** Words on screen that already say so. */
const SAYS_JAPAN = /일본|도쿄|교토|오사카|나라현|홋카이도|지바/;

/**
 * Photos to look at before a render: named after Japan while the screen does not say where they are
 * from. Three Japanese rice bales, one with a readable sign, stood in for a Goryeo storehouse (#1142).
 * A note, not an error: a plain sea or misty hill may stay.
 */
export function originNotes(s: LongScript): string[] {
  const notes = new Map<string, string>();
  for (const { image, kind, where, line } of shotsOf(s)) {
    if (kind !== 'photo' || notes.has(image)) continue;
    // NARA in capitals is the US National Archives.
    const name = image.replace(/\bNARA\b/g, '');
    if (!FROM_JAPAN.test(name) || SAYS_JAPAN.test(where ?? '')) continue;
    const [, c, l] = line.match(/^c(\d+)l(\d+)$/)!;
    const at = [`${Number(c) + 1}장 ${Number(l) + 1}줄`, where].filter(Boolean).join(', ');
    notes.set(image, `일본 사진 같은데 화면에 나라가 안 적혀 있어요: ${image} (${at})`);
  }
  return [...notes.values()];
}

export interface LongShot {
  /** The picture's key in `photos`: the line's key, plus "s<n>" for its later scenes. */
  key: string;
  /** The line it belongs to. */
  line: string;
  /** The clip it comes in with: a chapter card already shows its first line's picture. */
  from: string;
  /** Which of the line's pictures this is, and how many it has (they share the line evenly). */
  part: number;
  parts: number;
  /** What it shows: a Commons title or a scene prompt. */
  kind: Shot['kind'];
  image: string;
  where?: string;
  at?: string;
  mark?: PhotoMark;
}

/** Pictures in order, a run of lines over the same photo counted once so its drift never restarts. */
export function shotsOf(s: LongScript): LongShot[] {
  const shots: LongShot[] = [];
  s.chapters.forEach((c, ci) =>
    c.lines.forEach((l, li) => {
      const pics = picturesOf(l);
      const line = `c${ci}l${li}`;
      const from = li > 0 ? line : ci > 0 ? `c${ci}` : 'hook';
      pics.forEach((p, k) => {
        const image = p.kind === 'photo' ? p.title : p.prompt;
        const where = p.kind === 'photo' && p.where;
        const at = p.kind === 'photo' && p.at;
        const mark = p.kind === 'photo' && p.mark;
        if (p.kind === 'photo' && shots.at(-1)?.image === image) return;
        shots.push({
          key: k ? `${line}s${k}` : line,
          line,
          from,
          part: k,
          parts: pics.length,
          kind: p.kind,
          image,
          ...(where && { where }),
          ...(at && { at }),
          ...(mark && { mark }),
        });
      });
    }),
  );
  return shots;
}

/** Two region charts that look alike: same areas, view and roads (a road added is a new picture). */
function sameMap(a: RegionChart, b: RegionChart): boolean {
  return (
    JSON.stringify([...(a.areas ?? [])].sort()) === JSON.stringify([...(b.areas ?? [])].sort()) &&
    JSON.stringify(a.view ?? null) === JSON.stringify(b.view ?? null) &&
    JSON.stringify(a.roads ?? []) === JSON.stringify(b.roads ?? [])
  );
}

/** Longest hook: about 7 seconds read aloud, how long the cover may hold the screen (#794). */
export const HOOK_MAX = 60;

/** How long a chart stays up: on a long line it gives way to the line's photo, so nothing sits still past 6 s (#794). */
export function chartSeconds(lineSec: number, hasPicture: boolean): number {
  return hasPicture && lineSec > 8 ? 6 : lineSec;
}

/** Everything read aloud, in order: the hook, then each chapter's lines. Chapter titles are read from the second chapter on; the first follows the hook without a card (#794). */
export function linesOf(s: LongScript): { key: string; text: string; chapter: number }[] {
  const out = [{ key: 'hook', text: s.hook, chapter: -1 }];
  s.chapters.forEach((c, ci) => {
    if (ci > 0) out.push({ key: `c${ci}`, text: c.title, chapter: ci });
    c.lines.forEach((l, li) => out.push({ key: `c${ci}l${li}`, text: l.say, chapter: ci }));
  });
  return out;
}

/** YouTube chapter time: "MM:SS", or "H:MM:SS" past an hour. */
export function stamp(sec: number): string {
  const t = Math.floor(sec);
  const h = Math.floor(t / 3600);
  const mm = String(Math.floor((t % 3600) / 60)).padStart(2, '0');
  const ss = String(t % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Start second of each chapter; the first is 0 so YouTube shows chapters (it needs 00:00). */
export function chapterStarts(clips: { key: string; start: number }[], s: LongScript): number[] {
  return s.chapters.map((_, ci) =>
    ci === 0 ? 0 : (clips.find((c) => c.key === `c${ci}`)?.start ?? 0),
  );
}

/** The line above the sources in the description. */
export const SOURCES_HEAD = '참고 자료';
export const sourceLines = (s: LongScript) => s.sources.map((x) => `${x.title} – ${x.url}`);

/** Agencies whose public domain photos are signed in a dozen ways; the full signature stays on screen. */
const AGENCIES: [RegExp, string][] = [
  [/\bNASA\b/, 'NASA'],
  [/\bU\.?S\.? Air Force\b|\bUSAF\b|\bUnited States Air Force\b/, 'U.S. Air Force'],
  [/\bU\.?S\.? Space Force\b/, 'U.S. Space Force'],
  [
    /\bU\.?S\.? Navy\b|\bUSN\b|^MCSN\b|^Official Navy Page\b|^Mass Communication Specialist\b/,
    'U.S. Navy',
  ],
  [/\bDepartment of Defense\b/, 'U.S. DoD'],
  [/\bNational Park Se|\bNational Park$/, 'NPS'],
  [/\bNIST\b|\bNational Institute of Standards\b/, 'NIST'],
  [/\bBureau of Land Management\b/, 'BLM'],
  [/\bNational Weather Service\b/, 'NWS'],
  [/\bLibrary of Congress\b|\bPPOC\b/, 'Library of Congress'],
  [/National Science Foundation?\b|^NSF\b/, 'NSF'],
];

/** Who to thank, without where they live ("… from Milwaukee, WI, USA") or how they say it. */
function shortCredit(who: string, licence: string): string {
  const agency = licence === '퍼블릭 도메인' && AGENCIES.find(([r]) => r.test(who));
  if (agency) return agency[1];
  return who
    .replace(/^\[?I, (.+?), took this photograph.*$/, '$1')
    .replace(/ from [^/]+$/, '')
    .trim();
}

/** "사진: A · CC0" lines as one line per licence: YouTube takes 5,000 bytes, a hundred photos need more. */
function groupCredits(credits: string[]): string[] {
  const by = new Map<string, string[]>();
  for (const c of credits) {
    const cut = c.lastIndexOf(' · ');
    const [who, licence] = [
      c
        .slice(0, cut)
        .replace(/^사진: /, '')
        .trim(),
      c.slice(cut + 3),
    ];
    by.set(licence, [...(by.get(licence) ?? []), shortCredit(who, licence)]);
  }
  return [...by].map(([licence, who]) => `${licence}: ${[...new Set(who)].join(' / ')}`);
}

const PHOTOS_HEAD = '사진 (Wikimedia Commons)';

/** The description with its photo credits written anew; everything else stays (#950). */
export function withCredits(desc: string, credits: string[]): string {
  const lines = desc.split('\n');
  const at = lines.indexOf(PHOTOS_HEAD);
  if (at < 0) throw new Error('설명란에 사진 출처 칸이 없어요');
  const end = lines.indexOf('', at);
  return [
    ...lines.slice(0, at + 1),
    ...groupCredits(credits),
    ...(end < 0 ? [] : lines.slice(end)),
  ].join('\n');
}

/** The description: hook, chapter list, sources and photo credits. */
export function description(s: LongScript, starts: number[], credits: string[]): string {
  return [
    ...(s.ask ? [s.ask] : []),
    s.hook,
    '',
    ...s.chapters.map((c, i) => `${stamp(starts[i] ?? 0)} ${c.title}`),
    '',
    SOURCES_HEAD,
    ...sourceLines(s),
    '',
    ...(credits.length ? [PHOTOS_HEAD, ...groupCredits(credits)] : []),
    ...(s.chapters.some((c) => c.lines.some((l) => l.scene || l.shots?.length))
      ? ['', '장면 그림은 AI(FLUX.2)로 그렸어요. 사실 관계는 위 참고 자료를 따랐어요.']
      : []),
  ].join('\n');
}

type Timed = { text: string; start: number; end: number };

/** What the voice says of a text: letters and digits only. */
const letters = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '');

/** Least share of the script's letters the voice must report for its times to be trusted. */
const HEARD = 0.8;

/**
 * The spoken word behind each letter of the script, or null when they say different things. The
 * voice sometimes reports a word that is not there ("해구 서구 서울에서", #821), so the letters are
 * matched as the longest run in common; one that was not heard goes with the letter before it.
 */
function align(script: string[], heard: { letter: string; w: Timed }[]): Timed[] | null {
  const [n, m] = [script.length, heard.length];
  // common[i][j]: letters in common from script i and heard j on.
  const common = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      common[i]![j] =
        script[i] === heard[j]!.letter
          ? common[i + 1]![j + 1]! + 1
          : Math.max(common[i + 1]![j]!, common[i]![j + 1]!);
  if (!n || common[0]![0]! < n * HEARD) return null;
  const out: Timed[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    while (j < m && script[i] !== heard[j]!.letter && common[i]![j + 1]! >= common[i + 1]![j]!) j++;
    const hit = j < m && script[i] === heard[j]!.letter;
    out.push(hit ? heard[j]!.w : (out.at(-1) ?? heard[0]!.w));
    if (hit) j++;
  }
  return out;
}

/**
 * The script's own words (with punctuation) timed by the spoken ones, matched letter by letter:
 * the voice reports words without punctuation and may cut one written word in two.
 */
function timedWords(words: Timed[], text: string): Timed[] {
  const heard = words.flatMap((w) => [...letters(w.text)].map((letter) => ({ letter, w })));
  const byLetter = align([...letters(text)], heard);
  if (!byLetter) return words;
  const out: Timed[] = [];
  let at = 0;
  for (const token of text.split(/\s+/).filter(Boolean)) {
    const n = [...letters(token)].length;
    const last = out.at(-1);
    if (n) out.push({ text: token, start: byLetter[at]!.start, end: byLetter[at + n - 1]!.end });
    else if (last) last.text = `${last.text} ${token}`;
    at += n;
  }
  return out;
}

/** A punch line needs this long on screen before its line ends (seconds). */
const PUNCH_READ = 1.2;

/** Seconds into the line when its punch lands: with `punchAt`'s words, never under the gauge. */
export function punchStart(
  line: Pick<LongLine, 'say' | 'punchAt'>,
  words: Timed[],
  { length, gauge = 0 }: { length: number; gauge?: number },
): number {
  const at = line.punchAt ? line.say.indexOf(line.punchAt) : -1;
  if (at < 0) return gauge;
  const heard = words.flatMap((w) => [...letters(w.text)].map((letter) => ({ letter, w })));
  const spoken = align([...letters(line.say)], heard);
  const start = spoken?.[[...letters(line.say.slice(0, at))].length]?.start ?? 0;
  return Math.max(gauge, Math.min(start, length - PUNCH_READ));
}

/** Cost of one more chunk, and what ending it at a comma saves. */
const CHUNK_COST = 100;
const COMMA_SAVES = 60;
/** Words that lean on the one before (심을 때, 두는 게, 열 그루 중) cost extra to start a chunk. */
const LEANS =
  /^(때|게|것|걸|건|거|겁|수|중|뒤|전|채|적|줄|만큼|뿐|위해|대해|나서|때문)(에|에는|에도|는|은|도|만|이|를|의|죠|니다|입니다|서|야|에요|예요)?[.,?!]?$/;
const LEAN_COST = 80;

/** Splits one sentence into the fewest, evenest chunks, so no word is left on its own. */
function splitEvenly(words: Timed[], maxChars: number): Timed[] {
  // best[i]: the cheapest way to show the first i words; `from` is where its last chunk starts.
  const best = [{ cost: 0, from: 0 }];
  for (let i = 1; i <= words.length; i++) {
    let pick = { cost: Infinity, from: i - 1 };
    const saves = i < words.length && words[i - 1]!.text.endsWith(',') ? COMMA_SAVES : 0;
    const leans = LEANS.test(words[i]?.text ?? '') ? LEAN_COST : 0;
    for (let from = i - 1, chars = 0; from >= 0; from--) {
      chars += words[from]!.text.length;
      if (chars > maxChars && from < i - 1) break;
      const cost =
        best[from]!.cost + CHUNK_COST - saves + leans + Math.max(0, maxChars - chars) ** 2;
      if (cost < pick.cost) pick = { cost, from };
    }
    best.push(pick);
  }
  const out: Timed[] = [];
  for (let i = words.length; i > 0; i = best[i]!.from) {
    const part = words.slice(best[i]!.from, i);
    const text = part.map((w) => w.text).join(' ');
    out.unshift({ text, start: part[0]!.start, end: part.at(-1)!.end });
  }
  return out;
}

/**
 * Subtitle chunks of a line: whole words up to `maxChars` letters, a new chunk for each sentence,
 * each shown until the next begins.
 */
export function subtitleChunks(words: Timed[], text: string, maxChars = 24): Timed[] {
  const sentences: Timed[][] = [[]];
  for (const w of timedWords(words, text)) {
    sentences.at(-1)!.push(w);
    if (/[.?!]["'”’)]*$/.test(w.text)) sentences.push([]);
  }
  const out = sentences.flatMap((s) => splitEvenly(s, maxChars));
  for (let i = 0; i < out.length - 1; i++) out[i]!.end = out[i + 1]!.start;
  return out;
}

/** A tiny placeholder for the Remotion studio; real scripts come from the long-form skill. */
export const SAMPLE_LONG: LongScript = {
  title: '고라니는 왜 아무도 안 먹을까',
  hook: '사슴고기는 고급 요리인데, 고라니는 왜 식탁에 없을까요?',
  chapters: [
    {
      title: '뿔 대신 송곳니',
      lines: [{ say: '고라니는 뿔이 없어요.', image: 'File:Water deer.jpg' }],
    },
  ],
  sources: [],
};

export type Shot =
  | { kind: 'scene'; prompt: string }
  | { kind: 'photo'; title: string; where?: string; at?: string; mark?: PhotoMark };

/** The pictures of one line, in order (#780): its AI scenes, else its Commons photo; then its cuts. */
export function picturesOf(
  l: Pick<LongLine, 'image' | 'where' | 'at' | 'mark' | 'scene' | 'shots' | 'cuts'>,
): Shot[] {
  const photo = ({ image, where, at, mark }: LongPicture): Shot => ({
    kind: 'photo',
    title: image,
    ...(where && { where }),
    ...(at && { at }),
    ...(mark && { mark }),
  });
  const scenes = l.shots?.length ? l.shots : l.scene ? [l.scene] : [];
  const first: Shot[] = scenes.length
    ? scenes.map((prompt) => ({ kind: 'scene', prompt }))
    : l.image
      ? [photo({ ...l, image: l.image })]
      : [];
  return [...first, ...(l.cuts ?? []).map(photo)];
}

/** When each of `n` shots starts within a line spoken from `start` to `end`. */
export function shotTimes(start: number, end: number, n: number): number[] {
  const step = (end - start) / Math.max(1, n);
  return Array.from(
    { length: Math.max(1, n) },
    (_, i) => Math.round((start + i * step) * 1000) / 1000,
  );
}

/** The full prompt: the episode's look first (same style all video long), then the scene. */
export function scenePrompt(style: string, scene: string): string {
  return `${style}. ${scene}. Wide cinematic composition, subject centered, no text, no letters, no captions, no watermark.`;
}

/** Numbers said in a line: each run of digits ("3만 6천" counts as two, "4,800" as one). */
export function numbersIn(say: string): number {
  return say.match(/\d[\d,.]*/g)?.length ?? 0;
}

/** Most numbers one line may carry: past this it is a fact list, not a story (#813). */
export const MAX_LINE_NUMBERS = 2;
/** Share of sentences that may end like an explainer (~에요/~해요) rather than a narrator (~습니다/~죠). */
export const MAX_EXPLAINER_SHARE = 0.4;

const EXPLAINER_END = /(에요|예요|해요|돼요|아요|어요|여요|네요|래요|세요)$/;

/**
 * The benchmark (#813, 「덤블도어 vs 볼드모트」 69만) tells a story in a narrator's voice:
 * few numbers, scenes and people. Ours read like an AI listing facts. These catch the symptoms.
 */
export function storyErrors(s: Pick<LongScript, 'chapters'>): string[] {
  const errs: string[] = [];
  let sentences = 0;
  let explainer = 0;
  s.chapters.forEach((c, ci) => {
    let total = 0;
    c.lines.forEach((l, li) => {
      const n = numbersIn(l.say ?? '');
      total += n;
      if (n > MAX_LINE_NUMBERS)
        errs.push(
          `${ci + 1}장 ${li + 1}줄: 숫자가 ${n}개예요 (${MAX_LINE_NUMBERS}개까지). 숫자 대신 장면이나 비교 하나로 말해요`,
        );
      for (const raw of (l.say ?? '').split(/[.!?]+/)) {
        const t = raw.trim().replace(/[,"'”’)\s]+$/, '');
        if (!t) continue;
        sentences++;
        if (EXPLAINER_END.test(t)) explainer++;
      }
    });
    if (c.lines.length > 0 && total > c.lines.length)
      errs.push(
        `${ci + 1}장: 숫자가 ${total}개로 줄 수(${c.lines.length})보다 많아요. 사실 나열이 아니라 이야기로 써요`,
      );
  });
  if (sentences > 0 && explainer / sentences > MAX_EXPLAINER_SHARE)
    errs.push(
      `문장 ${sentences}개 중 ${explainer}개가 "~에요/~해요"로 끝나요. 해설체(~습니다/~죠/~까요)로 써요 (${Math.round(MAX_EXPLAINER_SHARE * 100)}%까지)`,
    );
  return errs;
}

/** Years and months counted from the day of writing. "지난해" is left out: stories use it for their own time. */
const DATED = /올해|재작년|작년|지난 ?\d+월/;
/** Someone else's words ("…라고요"): the year is theirs, not the narrator's. */
const REPORTED = /고요$/;

/** Episodes wait weeks for their turn and are watched for years, so "올해" goes wrong (#1086). */
export function datedErrors(s: Pick<LongScript, 'title' | 'hook' | 'ask' | 'chapters'>): string[] {
  const said: [string, string | undefined][] = [
    ['제목', s.title],
    ['첫 문장', s.hook],
    ['질문', s.ask],
    ...s.chapters.flatMap((c, ci) =>
      c.lines.map((l, li): [string, string] => [`${ci + 1}장 ${li + 1}줄`, l.say ?? '']),
    ),
  ];
  return said.flatMap(([where, text]) => {
    const word = (text ?? '')
      .split(/[.!?]+/)
      .filter((t) => !REPORTED.test(t.trim()))
      .join('.')
      .match(DATED)?.[0];
    return word
      ? [`${where}: "${word}"라는 말은 시간이 지나면 틀려요. "2026년"처럼 연도로 말해요`]
      : [];
  });
}

/** On a ladder episode no picture should hold a whole long line: past this many seconds, two pictures (#817). */
export const LADDER_LINE_SECONDS = 7;

export function longLineErrors(s: Pick<LongScript, 'ladder' | 'chapters'>): string[] {
  if (!s.ladder) return [];
  const errs: string[] = [];
  s.chapters.forEach((c, ci) =>
    c.lines.forEach((l, li) => {
      const sec = (l.say ?? '').replace(/\s/g, '').length / LONG_SYLLABLES_PER_SECOND;
      if (sec > LADDER_LINE_SECONDS && picturesOf(l).length < 2)
        errs.push(
          `${ci + 1}장 ${li + 1}줄: 약 ${Math.round(sec)}초짜리 줄이에요. 사진을 2장 이상 (cuts) 붙여요`,
        );
    }),
  );
  return errs;
}

/** Subtitle pieces, the words that carry a number marked hot so they stand out (#819, like the benchmarks). */
export function highlightParts(text: string): { text: string; hot: boolean }[] {
  const out: { text: string; hot: boolean }[] = [];
  for (const piece of text.split(/(\s+)/)) {
    if (!piece) continue;
    const hot = /\d/.test(piece);
    const last = out.at(-1);
    // Spaces and plain words run together; each number word stands alone.
    if (last && !last.hot && !hot) last.text += piece;
    else out.push({ text: piece, hot });
  }
  return out;
}

/** Longest punch line: it has to land in one look. */
export const PUNCH_MAX = 16;

export function punchErrors(s: Pick<LongScript, 'chapters'>): string[] {
  const errs: string[] = [];
  s.chapters.forEach((c, ci) =>
    c.lines.forEach((l, li) => {
      if (l.punch !== undefined && (!l.punch.trim() || l.punch.length > PUNCH_MAX))
        errs.push(
          `${ci + 1}장 ${li + 1}줄: punch는 1~${PUNCH_MAX}자예요 (지금 ${l.punch.length}자)`,
        );
      if (l.punchAt !== undefined && (!l.punch || !l.punchAt || !l.say.includes(l.punchAt)))
        errs.push(
          `${ci + 1}장 ${li + 1}줄: punchAt은 punch가 있는 줄의 say 안에 있는 말이어야 해요`,
        );
    }),
  );
  return errs;
}
