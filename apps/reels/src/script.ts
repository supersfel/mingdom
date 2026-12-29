import { SOURCES, stale } from './collect/sources.ts';
import { isJapanese, MAX_PICS } from './illust.ts';
import { paceOf } from './theme.ts';
import { toonErrors, type Art } from './toon.ts';
/**
 * The script Claude writes for one reel. The renderer only ever draws what is in here,
 * so the checks below are what keeps a reel short, readable and on time.
 */
export type Format = 'card' | 'story' | 'top3' | 'toon' | 'life';
/** Every kind of reel that goes out: spoken scripts, and voiceless data sims (sims/, #1023). */
export type ReelFormat = Format | 'sim';

/** One more picture inside a line (#940): the same choices as the line's own. */
export type Cut = Pick<Line, 'photo' | 'focus' | 'zoom' | 'who'>;

export interface Line {
  /** What the voice says. */
  say: string;
  /** What the screen shows while it is said (short); defaults to the spoken words. */
  show?: string;
  /** English words to search a photo for this beat; without one, the last photo stays. */
  pic?: string;
  /** Words of `show` to paint yellow. */
  mark?: string;
  /** Toon reels (#545): the panel drawn while this line is said. */
  art?: Art;
  /** Life reels (#749): exact Wikimedia Commons file, e.g. "File:Sohn Kee-chung 1936b.jpg". */
  photo?: string;
  /** Which part of the photo to keep in frame, CSS object-position ("50% 20%"). */
  focus?: string;
  /** Close-up on `focus`: 1 (whole width) to 3. */
  zoom?: number;
  /** Life reels: whose photo this is, when not the subject ("남편 윌리엄 홀"); '' hides the name. */
  who?: string;
  /** Life reels: up to two more pictures while this line is said, sharing its time (#940). */
  cuts?: Cut[];
}

/** Where a claim in a life reel was checked. */
export interface Fact {
  claim: string;
  url: string;
}

export interface Script {
  format: Format;
  /** For the app list, max 40 characters. */
  title: string;
  /** First second: one punchy sentence and the words to paint yellow. */
  hook: {
    text: string;
    highlight: string;
    pic?: string;
    photo?: string;
    focus?: string;
    zoom?: number;
    /** Life reels: what the opening photo is, when it is not the person ('1957년의 묘', #937). */
    who?: string;
  };
  lines: Line[];
  /**
   * The community post, drawn like a capture right after the hook (#303): the site, its real
   * title and comment count as listed. `summary` is no longer read out or drawn (#558); old scripts
   * may still carry it (our own words, never copied).
   */
  post?: { site: string; title: string; summary?: string; comments?: number };
  /** Life reels: name and years on the photo, e.g. "손기정 (1912~2002)". */
  who?: string;
  /** Life reels: the question for the caption and first comment, when the outro tells the ending (#937). */
  ask?: string;
  /**
   * Life reels: the drama on air whose scene this answers ('문무', #971). Only the YouTube title,
   * caption and tags name it; the release keeps the plain title so stock and duplicates still match.
   */
  drama?: string;
  /** Life reels: what was checked, and where (two sites or more). */
  facts?: Fact[];
  /** Card reels: what people said, summarized in our own words (never quoted). */
  reactions?: { text: string; reply?: boolean }[];
  /** TOP3 reels: rank 1..3, the third is revealed last. */
  items?: { rank: 1 | 2 | 3; title: string; note: string; pic?: string }[];
  /** A 1-or-2 poll before the outro (every format, #476): the easiest comment anyone can leave. */
  vote?: Vote;
  /**
   * Our own view in one line (#395), read after the comments: YouTube does not pay for templated
   * stories without the creator's own perspective. Required in every format (#476).
   */
  take?: { say: string; show: string };
  /** Last beat: a question that invites comments. */
  outro: { say: string; show: string };
  /** Where the topic came from (site names only). */
  sources: string[];
  mood: 'calm' | 'fun';
}

export interface Vote {
  question: string;
  a: string;
  b: string;
}

/** A choice that starts with its own number: "1. …", "1) …", "1번 …", "① …" (#473). */
const NUMBERED = /^\s*(?:[0-9]+\s*(?:[.):번]|\s)|[①-⑳])/;

/** What the voice says for a vote. */
export const voteSay = (v: Vote) => `${v.question} ${v.a}면 1, ${v.b}면 2. 댓글로 남겨 주세요!`;

/**
 * Card and story reels ask the vote right after the story, before the comments (#702): the vote
 * used to come at ~82% of the reel while viewers left at ~65% (지속률 중앙값 64.5%), so most never
 * saw it. TOP3 needs its ranks first and a toon its whole story, so they keep it at the end.
 */
export const voteFirst = (s: Pick<Script, 'format' | 'vote'>): boolean =>
  s.vote !== undefined && (s.format === 'card' || s.format === 'story');

/** Goes into a hidden HTML comment and a hashtag, so letters, digits and spaces only. */
const DRAMA = /^[\p{L}\p{N}][\p{L}\p{N} ]{0,19}$/u;

const FORMATS: readonly Format[] = ['card', 'story', 'top3', 'toon', 'life'];
/** Syllables per second of a finished reel, pauses included (measured 2026-12-08 at +50%/+62%, #315). */
export const SYLLABLES_PER_SECOND = 8;
export const LIMITS = {
  hook: 26,
  show: 24,
  /** Two lines under the photo. */
  lifeShow: 34,
  title: 40,
  reaction: 40,
  pic: 40,
  voteQuestion: 20,
  postTitle: 60,
  postSummary: 70,
  choice: 12,
  ask: 60,
  minSeconds: 12,
  // Shorts that hold: 15~30s (reels-style 2). 36~38s reels went out on 2026-12-10·11.
  maxSeconds: 30,
} as const;

/**
 * Longest reel per format. Stories ran 26~29s and lost people at 12~20s (지속률 중앙값 56.8%)
 * while ~25s cards held 84.3% (ops.json 2026-12-20, #658), so stories stop at 25s.
 */
const MAX_SECONDS: Partial<Record<Format, number>> = { story: 25, life: 60 };
/** A life needs room to turn; the channels that grow with them run ~60s (#749). */
const MIN_SECONDS: Partial<Record<Format, number>> = { life: 35 };
export const maxSecondsFor = (format: Format): number => MAX_SECONDS[format] ?? LIMITS.maxSeconds;
/**
 * The real voice runs 0~3s over the estimate (tail, pauses): slack so a story that passed the
 * check is not thrown away after drawing, never past LIMITS.maxSeconds.
 */
const REAL_SLACK = 3;

const spoken = (s: Script) => [
  s.hook.text,
  ...s.lines.map((l) => l.say),
  ...(s.reactions ?? []).map((r) => r.text),
  ...(s.items ?? []).map((i) => `${i.title} ${i.note}`),
  ...(s.take ? [s.take.say] : []),
  ...(s.vote ? [voteSay(s.vote)] : []),
  s.outro.say,
];

/** How long the voice will talk, roughly, counting Hangul/letters/digits only. */
export function estimateSeconds(s: Script): number {
  const n = spoken(s)
    .join('')
    .replace(/[^0-9A-Za-z가-힣]/g, '').length;
  return n / paceOf(s.format).syllables;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
const isStr = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;

/** Everything wrong with a script, in Korean; empty means it can be rendered. */
export function checkScript(x: unknown): string[] {
  if (!isObj(x)) return ['대본이 객체가 아니에요'];
  const errors: string[] = [];
  const showMax = x.format === 'life' ? LIMITS.lifeShow : LIMITS.show;
  if (!FORMATS.includes(x.format as Format))
    errors.push('형식은 card·story·top3·toon·life 중 하나예요');
  if (!isStr(x.title) || x.title.length > LIMITS.title)
    errors.push(`제목은 ${LIMITS.title}자 이하`);
  const hook = x.hook;
  if (!isObj(hook) || !isStr(hook.text)) errors.push('훅 문장이 없어요');
  else {
    if (hook.text.length > LIMITS.hook)
      errors.push(`훅은 ${LIMITS.hook}자 이하 (첫 1초에 읽혀야 해요)`);
    if (!isStr(hook.highlight) || !hook.text.includes(hook.highlight))
      errors.push('강조할 말은 훅 문장 안에 있어야 해요');
  }
  // One story, one dilemma: lists lose people in the first seconds (사용자 2026-12-15, TOP3 244·1회).
  if (
    x.format !== 'top3' &&
    [x.title, isObj(hook) ? hook.text : ''].some(
      (t) => typeof t === 'string' && /TOP ?\d|탑 ?\d|모음|랭킹|\d가지/i.test(t),
    )
  )
    errors.push('한 가지 이야기만 해요: 제목·훅에 TOP3·모음·N가지 같은 목록은 안 돼요');
  if (!Array.isArray(x.lines) || x.lines.length === 0) errors.push('본문 줄이 없어요');
  else
    for (const [i, l] of (x.lines as unknown[]).entries()) {
      if (!isObj(l) || !isStr(l.say)) errors.push(`${i + 1}번째 줄에 말할 내용이 없어요`);
      else if (isStr(l.show) && l.show.length > showMax)
        errors.push(`${i + 1}번째 줄 화면 글자는 ${showMax}자 이하`);
      else if (
        l.mark !== undefined &&
        (!isStr(l.mark) || !String(l.show ?? l.say).includes(l.mark))
      )
        errors.push(`${i + 1}번째 줄 강조할 말은 그 줄 화면 글자 안에 있어야 해요`);
    }
  // Every format carries our own view (#395), TOP3 included (#476).
  {
    const t = x.take;
    if (!isObj(t) || !isStr(t.say) || !isStr(t.show) || t.show.length > LIMITS.show)
      errors.push(`내 생각 한 줄(take)이 필요해요: 화면 글자 ${LIMITS.show}자 이하`);
  }
  if (!isObj(x.outro) || !isStr(x.outro.say) || !isStr(x.outro.show))
    errors.push('마무리가 없어요');
  if (!Array.isArray(x.sources) || !x.sources.every(isStr)) errors.push('출처 목록이 없어요');
  const pics = [
    isObj(hook) ? hook.pic : undefined,
    ...(Array.isArray(x.lines) ? x.lines : []).map((l: unknown) => (isObj(l) ? l.pic : undefined)),
    ...(Array.isArray(x.items) ? x.items : []).map((i: unknown) => (isObj(i) ? i.pic : undefined)),
  ].filter((p) => p !== undefined);
  // English → photo search, Japanese → いらすとや (#316). No Korean: neither site understands it.
  if (
    pics.some((p) => !isStr(p) || p.length > LIMITS.pic || !(/^[ -~]+$/.test(p) || isJapanese(p)))
  )
    errors.push(`그림 검색어는 영어(사진) 또는 일본어(いらすとや)로 ${LIMITS.pic}자 이하`);
  // いらすとや allows 20 illustrations per video; stay well under (#316).
  if (new Set(pics).size > MAX_PICS) errors.push(`그림은 한 영상에 ${MAX_PICS}개까지예요`);
  // The concept (#277): every reel ends on a 1 vs 2 vote; TOP3 too, e.g. "1위 vs 3위" (#476).
  // A real person's life is not something to vote on (#749).
  if (x.vote === undefined && x.format !== 'life') errors.push('1 vs 2 투표가 꼭 있어야 해요');
  if (x.vote !== undefined) {
    const v = x.vote;
    const ok =
      isObj(v) &&
      isStr(v.question) &&
      isStr(v.a) &&
      isStr(v.b) &&
      v.question.length <= LIMITS.voteQuestion &&
      v.a.length <= LIMITS.choice &&
      v.b.length <= LIMITS.choice &&
      v.a !== v.b;
    if (!ok)
      errors.push(
        `투표는 질문 ${LIMITS.voteQuestion}자, 선택지 ${LIMITS.choice}자 이하로 서로 다르게`,
      );
    // The reel draws the 1·2 badges, the caption writes "1)" and the voice says "…면 1" (#473).
    if (isObj(v) && [v.a, v.b].some((c) => isStr(c) && NUMBERED.test(c)))
      errors.push('투표 선택지에 번호(1. 2.)를 붙이지 마세요. 번호는 영상이 달아요');
  }
  if (x.post !== undefined) {
    const p = x.post;
    if (!isObj(p) || !isStr(p.site) || !SOURCES.some((src) => src.name === p.site))
      errors.push(
        `글 캡처의 출처는 읽는 사이트 중 하나예요 (${SOURCES.map((src) => src.name).join(', ')})`,
      );
    else if (!isStr(p.title) || p.title.length > LIMITS.postTitle)
      errors.push(`글 제목은 ${LIMITS.postTitle}자 이하`);
    else if (
      p.summary !== undefined &&
      (!isStr(p.summary) || p.summary.length > LIMITS.postSummary)
    )
      errors.push(`본문 요약은 ${LIMITS.postSummary}자 이하, 우리 말로`);
    else if (
      p.comments !== undefined &&
      !(Number.isInteger(p.comments) && (p.comments as number) >= 0)
    )
      errors.push('댓글 수는 목록에 보이던 숫자 그대로');
  }
  if (x.mood !== 'calm' && x.mood !== 'fun') errors.push('말투는 calm·fun 중 하나예요');

  // Comments carry the reel (#313): a card has 2~6, a story 2~4. Any of them can be a reply.
  if (x.format === 'card' || x.format === 'story') {
    const r = x.reactions;
    const [min, max] = x.format === 'card' ? [2, 6] : [2, 4];
    const name = x.format === 'card' ? '카드형' : '사연형';
    if (!Array.isArray(r) || r.length < min || r.length > max)
      errors.push(`${name}은 반응 ${min}~${max}개`);
    else if (
      !r.every(
        (t) =>
          isObj(t) &&
          isStr(t.text) &&
          t.text.length <= LIMITS.reaction &&
          (t.reply === undefined || typeof t.reply === 'boolean'),
      )
    )
      errors.push(`반응은 ${LIMITS.reaction}자 이하, reply는 true/false`);
  }
  if (x.drama !== undefined && !(x.format === 'life' && isStr(x.drama) && DRAMA.test(x.drama)))
    errors.push('작품 이름(drama)은 실화 인물 편에만, 글자·숫자·띄어쓰기 20자 이하');
  if (x.format === 'toon') {
    errors.push(...toonErrors(x as unknown as Script));
    if (pics.length) errors.push('만화형은 그림 검색어(pic) 대신 컷마다 art를 써요');
  }
  if (x.format === 'life') errors.push(...lifeErrors(x));
  if (x.format === 'top3') {
    const items = x.items;
    const ranks = Array.isArray(items) ? items.map((i) => (isObj(i) ? i.rank : 0)).sort() : [];
    if (ranks.join() !== '1,2,3') errors.push('TOP3형은 1·2·3위가 하나씩 있어야 해요');
  }
  if (
    isObj(x) &&
    [x.title, isObj(x.hook) ? x.hook.text : ''].some((t) => typeof t === 'string' && stale(t))
  )
    errors.push('올드한 단골 논쟁이에요. 오늘 커뮤에서 나온 주제로 바꿔 주세요');
  if (errors.length === 0) {
    const e = lengthError(estimateSeconds(x as unknown as Script), x.format as Format);
    if (e) errors.push(e);
  }
  return errors;
}

const host = (url: unknown): string | null => {
  try {
    const u = new URL(String(url));
    return u.protocol === 'https:' ? u.hostname.replace(/^www\./, '') : null;
  } catch {
    return null;
  }
};
const COMMONS_FILE = /^File:[^|#<>[\]{}]+\.(jpe?g|png)$/i;
const FOCUS = /^\d{1,3}% \d{1,3}%$/;
const LIFE_MIN_PHOTOS = 3;
const LIFE_MAX_CUTS = 2;

/** A true story about a real person: named, checked in two places, shown in real photos (#749). */
function lifeErrors(x: Record<string, unknown>): string[] {
  const errors: string[] = [];
  if (!isStr(x.who) || x.who.length > 30) errors.push('인물 이름(who)이 필요해요: 30자 이하');
  const facts = Array.isArray(x.facts) ? x.facts : [];
  const hosts = facts.map((f) => (isObj(f) && isStr(f.claim) ? host(f.url) : null));
  if (facts.length < 3 || hosts.includes(null))
    errors.push('근거(facts)가 3개 이상 필요해요: 확인한 내용과 https 주소');
  else if (new Set(hosts).size < 2) errors.push('근거는 서로 다른 사이트 2곳 이상에서');
  const beats = [x.hook, ...(Array.isArray(x.lines) ? x.lines : [])].filter(isObj);
  const cutsOf = (b: Record<string, unknown>) => (Array.isArray(b.cuts) ? b.cuts : []);
  const shots = beats.flatMap((b) => [b, ...cutsOf(b).filter(isObj)]);
  const same = (s: unknown) =>
    !isObj(s) || (s.photo === undefined && s.focus === undefined && s.zoom === undefined);
  if (
    beats.some(
      (b) =>
        b.cuts !== undefined &&
        (!Array.isArray(b.cuts) || b.cuts.length > LIFE_MAX_CUTS || b.cuts.some(same)),
    )
  )
    errors.push(
      `cuts는 줄마다 ${LIFE_MAX_CUTS}개까지, 하나하나 photo·focus·zoom 중 하나는 바꿔 주세요`,
    );
  const photos = shots.map((s) => s.photo).filter((p) => p !== undefined);
  if (!isObj(x.hook) || !isStr(x.hook.photo)) errors.push('첫 화면(hook)에 실제 사진이 필요해요');
  if (photos.some((p) => !isStr(p) || !COMMONS_FILE.test(p)))
    errors.push('사진은 위키미디어 공용 파일 이름으로: "File:….jpg"');
  if (new Set(photos).size < LIFE_MIN_PHOTOS)
    errors.push(`서로 다른 사진이 ${LIFE_MIN_PHOTOS}장 이상 필요해요`);
  if (shots.some((s) => s.focus !== undefined && !(isStr(s.focus) && FOCUS.test(s.focus))))
    errors.push('focus는 "50% 20%" 모양이에요');
  if (
    shots.some(
      (s) =>
        s.zoom !== undefined &&
        !(Number(s.zoom) >= 1 && Number(s.zoom) <= 3 && typeof s.zoom === 'number'),
    )
  )
    errors.push('zoom은 1~3 숫자예요');
  const names = shots.map((s) => s.who);
  if (names.some((w) => w !== undefined && !(typeof w === 'string' && w.length <= 30)))
    errors.push('줄 이름표(who)는 30자 이하 글자예요 (숨기려면 "")');
  if (x.ask !== undefined && (!isStr(x.ask) || x.ask.length > LIMITS.ask))
    errors.push(`댓글로 물을 질문(ask)은 ${LIMITS.ask}자 이하`);
  // One picture held too long is where people leave.
  const still = shots.map(same);
  if (still.some((s, i) => s && still[i + 1] && still[i + 2]))
    errors.push('같은 화면이 세 줄 넘게 이어져요: photo·focus·zoom 중 하나를 바꿔 주세요');
  if (shots.some((s) => s.pic !== undefined))
    errors.push('실화 인물은 검색 그림(pic) 대신 photo를 써요');
  return errors;
}

/** The length rule, for the estimate and again for the real voice track (make, before rendering). */
export function lengthError(
  seconds: number,
  format: Format = 'card',
  opts: { real?: boolean } = {},
): string | null {
  const max = maxSecondsFor(format);
  const min = MIN_SECONDS[format] ?? LIMITS.minSeconds;
  const cap = Math.max(max, LIMITS.maxSeconds);
  const allowed = opts.real ? Math.min(max + REAL_SLACK, cap) : max;
  if (seconds >= min && seconds <= allowed) return null;
  return `길이가 ${Math.round(seconds)}초예요. ${min}~${max}초로 맞춰 주세요 (본문 줄·댓글을 줄이거나 짧게)`;
}

/** Hand-written examples (made-up topics) for tests and renderer previews. */
export const SAMPLES: Record<Format, Script> = {
  life: {
    format: 'life',
    title: '금메달 따고 고개 숙인 남자, 56년 뒤 벌어진 일',
    who: '손기정 (1912~2002)',
    hook: {
      text: '금메달 따고 고개 숙인 남자',
      highlight: '고개 숙인',
      photo: 'File:Sohn Kee-chung (Kitei Son) Medal Ceremony 1936 Summer Olympics.jpg',
      focus: '50% 0%',
    },
    lines: [
      {
        say: '1936년 베를린, 마라톤 결승선을 가장 먼저 끊은 조선 청년.',
        show: '1936년 베를린, 가장 먼저 들어온 조선 청년',
        mark: '조선 청년',
        photo:
          'File:Korean-Sohn-Kee-Chung-in-goal-during-the-1936-Summer-Olympics-352112398912.jpg',
        who: '손기정 (1912~2002)',
        focus: '50% 0%',
      },
      {
        say: '그런데 시상대에 선 그는, 웃지 않았습니다.',
        show: '그런데 그는 웃지 않았습니다',
        mark: '웃지 않았습니다',
        photo: 'File:Sohn Kee-chung (Kitei Son) Medal Ceremony 1936 Summer Olympics.jpg',
        focus: '45% 0%',
        zoom: 1.7,
      },
      {
        say: '나라를 빼앗겨, 가슴에 일장기를 달고 뛰어야 했거든요.',
        show: '가슴에 일장기를 달고 뛰어야 했거든요',
        mark: '일장기',
        focus: '52% 58%',
        zoom: 1.8,
      },
      {
        say: '그는 상으로 받은 묘목을 끌어안아, 그 가슴을 가리려 했습니다.',
        show: '상으로 받은 묘목으로 가슴을 가리려 했습니다',
        mark: '가리려 했습니다',
        focus: '60% 40%',
        zoom: 1.1,
      },
      {
        say: '그리고 사인을 해 달라는 사람들에게는, 한글로 적었죠.',
        show: '사인은 한글로 적었죠',
        mark: '한글로',
        photo: 'File:Sohn Kee-chung and Ernie Harper 1936.jpg',
        who: '손기정 (1912~2002)',
        focus: '50% 0%',
      },
      {
        say: '손기정. 그 옆에는, 코리안.',
        show: '"손긔졍, KOREAN"',
        mark: 'KOREAN',
        photo: 'File:Sohn Kee-chung 1936b.jpg',
        who: '손기정 (1912~2002)',
        focus: '20% 60%',
        zoom: 1.5,
      },
      {
        say: '고국의 신문은 사진에서 일장기를 지워 버렸고, 그 대가로 발행이 멈췄습니다.',
        show: '신문은 일장기를 지웠고, 발행이 멈췄습니다',
        mark: '발행이 멈췄습니다',
        photo: 'File:Japanese flag erasure incident by Dong-a Ilbo on 25 August 1936.jpg',
        focus: '50% 8%',
      },
      {
        say: '세월이 흘러 1992년 8월 9일, 바르셀로나.',
        show: '1992년 8월 9일, 바르셀로나',
        mark: '8월 9일',
        photo: 'File:Sohn Kee-chung (Kitei Son) Marathon 1936 Summer Olympics.jpg',
        who: '손기정 (1912~2002)',
        focus: '50% 0%',
      },
      {
        say: '백발이 된 그가 지켜보는 앞에서, 황영조가 1등으로 들어옵니다.',
        show: '백발이 된 그 앞에서, 황영조가 1등으로',
        mark: '황영조',
        focus: '50% 5%',
        zoom: 1.6,
      },
      {
        say: '이번에는, 가슴에 태극기를 달고요.',
        show: '이번에는, 가슴에 태극기를 달고',
        mark: '태극기',
      },
      {
        say: '그가 고개를 숙였던 날로부터, 정확히 56년이 되는 날이었습니다.',
        show: '고개 숙인 그날로부터 정확히 56년',
        mark: '정확히 56년',
        photo: 'File:Sohn Kee-chung (Kitei Son) Medal Ceremony 1936 Summer Olympics.jpg',
        focus: '50% 0%',
      },
    ],
    take: {
      say: '저는 그가 진짜 금메달을 받은 날은, 이날이었다고 생각합니다.',
      show: '진짜 금메달은 이날 받은 게 아닐까요',
    },
    outro: {
      say: '여러분은 그의 이름을 어떻게 기억하고 계신가요?',
      show: '여러분은 그를 어떻게 기억하나요?',
    },
    facts: [
      {
        claim: '1936년 8월 9일 베를린 마라톤 우승, 시상대에서 묘목으로 일장기를 가리려 함',
        url: 'https://en.wikipedia.org/wiki/Sohn_Kee-chung',
      },
      {
        claim: '엽서에 "손긔졍 KOREAN 1936. 15. 8." 한글 서명',
        url: 'https://www.heraldk.com/article/2025072420033791328',
      },
      {
        claim: '1992년 8월 9일 바르셀로나에서 황영조의 우승을 직접 봄',
        url: 'https://www.asiae.co.kr/en/article/2021072115564120853',
      },
    ],
    sources: ['위키백과', '헤럴드경제', '아시아경제'],
    mood: 'calm',
  },
  card: {
    format: 'card',
    title: '출근길 지하철 백팩, 앞으로 메야 할까',
    hook: { text: '지하철 백팩, 앞으로 메야 함?', highlight: '앞으로', pic: 'subway commuters' },
    // A made-up post for previews (real reels take the title and count from the collected list).
    post: {
      site: '82쿡',
      title: '출근길 백팩 때문에 아침마다 기분 상해요',
      summary: '뒤로 멘 가방에 계속 밀려서 한마디 했다가 오히려 눈총 받았다는 사연',
      comments: 187,
    },
    lines: [
      {
        say: '요즘 출근길마다 백팩 때문에 싸움 난대요.',
        show: '출근길마다 백팩 때문에 싸움',
        mark: '싸움',
      },
      {
        say: '붐비는 지하철에서 백팩 뒤로 메면 뒷사람 얼굴을 친다는 거죠.',
        show: '뒤로 메면 뒷사람 얼굴 퍽',
        mark: '얼굴 퍽',
        pic: 'crowded subway train',
      },
      {
        say: '근데 댓글 반응은 완전 반반이에요.',
        show: '근데 반응은 완전 반반',
        mark: '완전 반반',
      },
    ],
    reactions: [
      { text: '앞으로 메면 앞사람 등 찌르는 건 똑같지 않음?' },
      { text: '그래도 뒤로 메면 모르고 치잖아', reply: true },
      { text: '그냥 손에 들면 다 해결됨ㅋㅋ' },
      { text: '출근길 2호선 타보면 이 말 나옴' },
    ],
    take: {
      say: '저는 지하철에선 앞으로 메는 게 그나마 배려라고 봐요.',
      show: '저는 앞으로 메기 편',
    },
    vote: { question: '여러분은 어떻게 메요?', a: '앞으로 메기', b: '손에 들기' },
    outro: { say: '다른 생각 있으면 댓글로 싸워 주세요.', show: '다른 의견은 댓글로' },
    sources: ['루리웹', '클리앙', '보배드림'],
    mood: 'calm',
  },
  story: {
    format: 'story',
    title: '편의점 신상 디저트, 하루 만에 품절된 사연',
    hook: { text: '하루 만에 전국 품절?', highlight: '전국 품절', pic: 'chocolate dessert cake' },
    lines: [
      { say: '어제 나온 편의점 신상 디저트가 있거든요.', show: '어제 나온 신상 디저트' },
      {
        say: '누가 후기 하나 올리자마자',
        show: '후기 하나 올라오자마자',
        pic: 'phone in hand',
      },
      {
        say: '동네 편의점 다 돌아도 없다는 글이 막 쏟아졌어요.',
        show: '어디에도 없음',
        pic: 'convenience store',
      },
      { say: '근데 진짜 문제는 그 다음이에요.', show: '진짜 문제는 그 다음' },
      { say: '되팔기 글이 정가 세 배로 올라온 거죠.', show: '되팔기 정가 3배', pic: 'money cash' },
      {
        say: '결국 편의점에서 다음 주에 물량 두 배로 푼대요.',
        show: '다음 주 물량 2배',
        pic: 'delivery boxes',
      },
    ],
    reactions: [
      { text: '세 배 주고 사는 사람이 더 신기함' },
      { text: '맛있으면 그럴 수도 있지', reply: true },
    ],
    take: {
      say: '솔직히 정가 세 배면 다음 주까지 기다리는 게 맞죠.',
      show: '세 배면 기다리는 게 맞죠',
    },
    vote: { question: '여러분이라면?', a: '줄 서서 먹는다', b: '안 먹는다' },
    outro: { say: '먹어 본 사람 후기 댓글로 부탁해요.', show: '먹어 본 사람 후기 좀' },
    sources: ['루리웹', '구글 트렌드'],
    mood: 'fun',
  },
  top3: {
    format: 'top3',
    title: '오늘 사람들이 제일 많이 싸운 3가지',
    hook: { text: '오늘 제일 많이 싸운 3가지', highlight: '3가지', pic: 'city crowd street' },
    lines: [
      { say: '오늘 사람들이 제일 많이 싸운 얘기, 1위부터 바로 갑니다.' },
      { say: '3위는 끝까지 보셔야 나와요.' },
    ],
    items: [
      {
        rank: 1,
        title: '지하철 백팩 논쟁',
        note: '앞으로 메기 vs 손에 들기',
        pic: 'subway commuters',
      },
      {
        rank: 2,
        title: '편의점 신상 디저트',
        note: '하루 만에 품절, 되팔이까지',
        pic: 'chocolate dessert cake',
      },
      { rank: 3, title: '첫눈 예보', note: '주말 약속 다 바뀌는 중', pic: 'snow city street' },
    ],
    take: { say: '저는 백팩이 1위인 게 제일 납득돼요.', show: '저는 백팩 1위 인정' },
    vote: { question: '진짜 1위는?', a: '백팩 논쟁', b: '첫눈 예보' },
    outro: { say: '여러분 순위는 어때요?', show: '여러분 순위는?' },
    sources: ['루리웹', '클리앙', '구글 트렌드'],
    mood: 'fun',
  },
  toon: {
    format: 'toon',
    title: '생일 선물로 게임기 받은 여친',
    hook: { text: '생일 선물이 남친 게임기?', highlight: '남친 게임기' },
    lines: [
      {
        say: '사귄 지 2년, 남친이 생일 선물을 내밀었대요.',
        show: '사귄 지 2년, 생일 선물',
        art: {
          cast: ['strawberry', 'broccoli'],
          scene:
            'At a cozy cafe table, the broccoli boy proudly hands a big pink gift box with a yellow ribbon to the strawberry girl. She is excited, sparkles around her.',
          bubbles: [{ who: 'broccoli', text: '생일 축하해!' }],
        },
      },
      {
        say: '열어 보니 남친이 갖고 싶다던 그 게임기.',
        show: '상자 안엔 남친이 원하던 게임기',
        mark: '게임기',
        art: {
          cast: ['strawberry', 'broccoli'],
          scene:
            'Same cafe. The strawberry girl holds up a handheld game console from the opened box, stunned with wide eyes. The broccoli boy grins and gives a thumbs up.',
          bubbles: [
            { who: 'strawberry', text: '이거… 게임기야?' },
            { who: 'broccoli', text: '같이 하면 되잖아!' },
          ],
        },
      },
      {
        say: '여친은 서운하고, 남친은 억울하대요.',
        show: '여친은 서운, 남친은 억울',
        art: {
          cast: ['strawberry', 'broccoli'],
          scene:
            'Same cafe. The strawberry girl crosses her arms and pouts with puffed cheeks and an anger mark. The broccoli boy sweats nervously, scratching his head, holding the console.',
          bubbles: [
            { who: 'strawberry', text: '네가 갖고 싶던 거잖아' },
            { who: 'broccoli', text: '좋아할 줄 알았지…' },
          ],
        },
      },
    ],
    take: {
      say: '저는 선물은 받는 사람 취향이 먼저라고 봐요.',
      show: '선물은 받는 사람 취향 먼저',
    },
    vote: { question: '누가 더 서운할까?', a: '여친 딸기', b: '남친 브로콜리' },
    outro: { say: '여러분이라면 어땠을지 댓글로 알려 주세요.', show: '여러분이라면?' },
    sources: ['네이트판'],
    mood: 'fun',
  },
};
