/**
 * The script Claude writes for one reel. The renderer only ever draws what is in here,
 * so the checks below are what keeps a reel short, readable and on time.
 */
export type Format = 'card' | 'story' | 'top3';

export interface Line {
  /** What the voice says. */
  say: string;
  /** What the screen shows while it is said (short); defaults to the spoken words. */
  show?: string;
  /** One emoji to illustrate the line (B/C backgrounds). */
  emoji?: string;
}

export interface Script {
  format: Format;
  /** For the app list, max 40 characters. */
  title: string;
  /** First second: one punchy sentence and the words to paint yellow. */
  hook: { text: string; highlight: string };
  lines: Line[];
  /** Card reels: what people said, summarized in our own words (never quoted). */
  reactions?: { text: string }[];
  /** TOP3 reels: rank 1..3, the third is revealed last. */
  items?: { rank: 1 | 2 | 3; title: string; note: string }[];
  /** Last beat: a question that invites comments. */
  outro: { say: string; show: string };
  /** Where the topic came from (site names only). */
  sources: string[];
  mood: 'calm' | 'fun';
}

const FORMATS: readonly Format[] = ['card', 'story', 'top3'];
/** Korean neural voices read about 7 syllables a second at a natural pace. */
const SYLLABLES_PER_SECOND = 7;
export const LIMITS = {
  hook: 26,
  show: 24,
  title: 40,
  reaction: 40,
  minSeconds: 15,
  maxSeconds: 50,
} as const;

const spoken = (s: Script) => [
  s.hook.text,
  ...s.lines.map((l) => l.say),
  ...(s.reactions ?? []).map((r) => r.text),
  ...(s.items ?? []).map((i) => `${i.title} ${i.note}`),
  s.outro.say,
];

/** How long the voice will talk, roughly, counting Hangul/letters/digits only. */
export function estimateSeconds(s: Script): number {
  const n = spoken(s)
    .join('')
    .replace(/[^0-9A-Za-z가-힣]/g, '').length;
  return n / SYLLABLES_PER_SECOND;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
const isStr = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;

/** Everything wrong with a script, in Korean; empty means it can be rendered. */
export function checkScript(x: unknown): string[] {
  if (!isObj(x)) return ['대본이 객체가 아니에요'];
  const errors: string[] = [];
  if (!FORMATS.includes(x.format as Format)) errors.push('형식은 card·story·top3 중 하나예요');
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
  if (!Array.isArray(x.lines) || x.lines.length === 0) errors.push('본문 줄이 없어요');
  else
    for (const [i, l] of (x.lines as unknown[]).entries()) {
      if (!isObj(l) || !isStr(l.say)) errors.push(`${i + 1}번째 줄에 말할 내용이 없어요`);
      else if (isStr(l.show) && l.show.length > LIMITS.show)
        errors.push(`${i + 1}번째 줄 화면 글자는 ${LIMITS.show}자 이하`);
    }
  if (!isObj(x.outro) || !isStr(x.outro.say) || !isStr(x.outro.show))
    errors.push('마무리가 없어요');
  if (!Array.isArray(x.sources) || !x.sources.every(isStr)) errors.push('출처 목록이 없어요');
  if (x.mood !== 'calm' && x.mood !== 'fun') errors.push('말투는 calm·fun 중 하나예요');

  if (x.format === 'card') {
    const r = x.reactions;
    if (!Array.isArray(r) || r.length < 2 || r.length > 3) errors.push('카드형은 반응 2~3개');
    else if (!r.every((t) => isObj(t) && isStr(t.text) && t.text.length <= LIMITS.reaction))
      errors.push(`반응은 ${LIMITS.reaction}자 이하`);
  }
  if (x.format === 'top3') {
    const items = x.items;
    const ranks = Array.isArray(items) ? items.map((i) => (isObj(i) ? i.rank : 0)).sort() : [];
    if (ranks.join() !== '1,2,3') errors.push('TOP3형은 1·2·3위가 하나씩 있어야 해요');
  }
  if (errors.length === 0) {
    const sec = estimateSeconds(x as unknown as Script);
    if (sec < LIMITS.minSeconds || sec > LIMITS.maxSeconds)
      errors.push(
        `길이가 ${Math.round(sec)}초예요. ${LIMITS.minSeconds}~${LIMITS.maxSeconds}초로 맞춰 주세요`,
      );
  }
  return errors;
}

/** Hand-written examples (made-up topics) for tests and renderer previews. */
export const SAMPLES: Record<Format, Script> = {
  card: {
    format: 'card',
    title: '출근길 ‘백팩 앞으로 메기’ 논쟁 터진 이유',
    hook: { text: '백팩 앞으로 메기, 매너일까?', highlight: '매너일까?' },
    lines: [
      {
        say: '오늘 커뮤니티 세 곳에서 동시에 불붙은 주제예요.',
        show: '커뮤 3곳 동시 화제',
        emoji: '🔥',
      },
      {
        say: '출근길 지하철에서 백팩을 앞으로 메야 하냐는 글이 올라왔는데요.',
        show: '지하철 백팩, 앞으로?',
      },
      { say: '반응이 정확히 반반으로 갈렸어요.', show: '반응은 딱 반반', emoji: '⚖️' },
    ],
    reactions: [
      { text: '러시아워엔 앞으로 메는 게 기본 매너 아님?' },
      { text: '앞으로 메면 오히려 자리를 더 차지한다는 의견도' },
      { text: '그냥 손에 들자는 제3의 길까지 등장' },
    ],
    outro: { say: '여러분은 어느 쪽이세요? 댓글로 알려 주세요.', show: '여러분은 어느 쪽?' },
    sources: ['더쿠', '루리웹', '클리앙'],
    mood: 'calm',
  },
  story: {
    format: 'story',
    title: '편의점 신상 디저트, 하루 만에 품절된 사연',
    hook: { text: '하루 만에 전국 품절?', highlight: '전국 품절' },
    lines: [
      {
        say: '어제 나온 편의점 신상 디저트가 있는데요.',
        show: '어제 나온 신상 디저트',
        emoji: '🍰',
      },
      { say: '한 사람이 후기를 올리자마자', show: '후기 하나 올라오자마자', emoji: '📱' },
      {
        say: '근처 편의점을 다 돌아도 없다는 글이 쏟아졌어요.',
        show: '어디에도 없음',
        emoji: '🏃',
      },
      { say: '근데 진짜 문제는 그 다음이었어요.', show: '진짜 문제는 그 다음', emoji: '😳' },
      { say: '되팔기 글이 정가의 세 배로 올라온 거죠.', show: '되팔기 정가 3배', emoji: '💸' },
      {
        say: '편의점 측은 다음 주에 물량을 두 배로 늘린다고 밝혔어요.',
        show: '다음 주 물량 2배',
        emoji: '📦',
      },
    ],
    outro: { say: '여러분은 줄 서서라도 드실 건가요?', show: '줄 서서 먹는다 vs 안 먹는다' },
    sources: ['더쿠', '구글 트렌드'],
    mood: 'fun',
  },
  top3: {
    format: 'top3',
    title: '오늘 커뮤에서 제일 시끄러웠던 3가지',
    hook: { text: '오늘 제일 시끄러웠던 3가지', highlight: '3가지' },
    lines: [
      { say: '오늘 커뮤니티에서 가장 뜨거웠던 이야기, 3위부터가 아니라 1위부터 갑니다.' },
      { say: '마지막 3위는 끝까지 보셔야 알 수 있어요.' },
    ],
    items: [
      { rank: 1, title: '지하철 백팩 논쟁', note: '세 곳에서 동시에 불붙었어요' },
      { rank: 2, title: '편의점 신상 디저트 품절', note: '하루 만에 되팔기까지 등장' },
      { rank: 3, title: '첫눈 예보', note: '주말 데이트 계획 다시 세우는 중' },
    ],
    outro: { say: '오늘 이슈 중에 뭐가 제일 공감되세요?', show: '제일 공감되는 건?' },
    sources: ['더쿠', '루리웹', '구글 트렌드'],
    mood: 'fun',
  },
};
