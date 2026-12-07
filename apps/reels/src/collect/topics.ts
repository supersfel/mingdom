import type { Post } from './parse.ts';

/** A subject talked about in more than one place. */
export interface Topic {
  keyword: string;
  /** Other words that always came with it. */
  also: string[];
  sources: string[];
  posts: Post[];
  /** 0–100: more places and more likes = hotter. */
  heat: number;
}

/** Endings dropped from the end of a word when what is left still has two or more letters. */
const PARTICLES = [
  '에서',
  '으로',
  '에게',
  '까지',
  '부터',
  '이랑',
  '한테',
  '처럼',
  '보다',
  '은',
  '는',
  '이',
  '가',
  '을',
  '를',
  '의',
  '에',
  '도',
  '로',
  '와',
  '과',
  '만',
];

const FILLER = new Set([
  '오늘',
  '진짜',
  '근데',
  '그냥',
  '이거',
  '저거',
  '이게',
  '무슨',
  '어떤',
  '하는',
  '있는',
  '없는',
  '같은',
  '너무',
  '요즘',
  '지금',
  '언제',
  '오냐',
  '실화냐',
  '시작',
  '맞나요',
  '사람',
  '사람들',
  '이유',
  '근황',
  // Words that fit any story.
  '한국',
  '한국인',
  '드라마',
  '영화',
  '여기서',
  '결국',
  '이번',
  '최근',
  '올해',
  '내년',
  '다시',
  '이제',
  '정말',
  '관련',
  '대한',
  '우리',
  '처음',
  '역대',
  '공개',
  '논란',
  '반응',
  '현재',
  '상황',
  '그리고',
  '하지만',
  '그래서',
  '아니',
  '이건',
  '그거',
  '그게',
  '하나',
  '모두',
  '제일',
  '가장',
  '유머',
  '게임',
  'jpg',
  'gif',
  'mp4',
  'ㅋㅋ',
  'ㅋㅋㅋ',
  'ㄷㄷ',
  'ㅎㅎ',
]);

/** Words worth comparing across sites, in the order they appear. */
export function keywords(title: string): string[] {
  const words = title
    .toLowerCase()
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(' ');
  const out: string[] = [];
  for (let w of words) {
    if (/\d/.test(w)) continue;
    // Longest ending first; if it would leave one letter (앞으로), the word is kept whole.
    const p = PARTICLES.find((s) => w.endsWith(s));
    if (p && w.length - p.length >= 2) w = w.slice(0, -p.length);
    // Short Latin words (vs, lol) say nothing on their own.
    const min = /^[a-z]+$/.test(w) ? 3 : 2;
    if (w.length < min || FILLER.has(w) || out.includes(w)) continue;
    out.push(w);
  }
  return out;
}

/**
 * Words seen on two or more sites, hottest first. A word whose posts are all inside a hotter
 * topic's posts is folded into it (지하철 + 백팩 → one topic), and posts with an `avoid` word are skipped.
 */
export function rankTopics(
  posts: Post[],
  { avoid = [], limit = 10 }: { avoid?: string[]; limit?: number } = {},
): Topic[] {
  const kept = posts.filter((p) => {
    const all = [p.title, ...(p.related ?? [])].join(' ');
    return !avoid.some((a) => a !== '' && all.includes(a));
  });

  // Likes only mean something next to the same site's likes: 0–1 on a log scale per site.
  const top = new Map<string, number>();
  for (const p of kept) top.set(p.source, Math.max(top.get(p.source) ?? 0, p.score));
  const weight = (p: Post) => {
    const max = top.get(p.source) ?? 0;
    return max > 0 ? Math.log10(1 + p.score) / Math.log10(1 + max) : 0;
  };

  const byWord = new Map<string, Post[]>();
  for (const p of kept) {
    const words = new Set([p.title, ...(p.related ?? [])].flatMap(keywords));
    for (const w of words) byWord.set(w, [...(byWord.get(w) ?? []), p]);
  }

  const candidates = [...byWord]
    .map(([keyword, list]) => {
      const sources = [...new Set(list.map((p) => p.source))];
      const avg = list.reduce((s, p) => s + weight(p), 0) / list.length;
      return { keyword, list, sources, avg, rank: sources.length + avg };
    })
    .filter((c) => c.sources.length >= 2)
    .sort((a, b) => b.rank - a.rank);

  const topics: Topic[] = [];
  for (const c of candidates) {
    const home = topics.find((t) => c.list.every((p) => t.posts.includes(p)));
    if (home) {
      home.also.push(c.keyword);
      continue;
    }
    topics.push({
      keyword: c.keyword,
      also: [],
      sources: c.sources,
      posts: c.list,
      heat: Math.min(100, Math.round(c.sources.length * 22 + c.avg * 20)),
    });
  }
  return topics.slice(0, limit);
}
