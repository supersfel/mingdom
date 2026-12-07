import {
  parse82cook,
  parseBobae,
  parseClien,
  parseInven,
  parseRuliweb,
  parseTodayhumor,
  parseTrends,
  type Post,
} from './parse.ts';

export interface Source {
  id: string;
  name: string;
  url: string;
  parse: (html: string) => Post[];
}

/**
 * Where hot topics are read from (ADR 0008, robots.txt checked 2026-12-07). One list page each.
 * Left out: DC·FMKorea·Instiz (block AI bots), Nate Pann (blocks all bots),
 * theqoo (shuts out every Anthropic crawler by name), Ppomppu (answers bots with 403),
 * MLBPARK·SLR클럽 (allow only search engines), Naver News (blocks all bots), 웃긴대학 (blocks its best board).
 * Added 2026-12-07 (#294), robots.txt checked that day: 오늘의유머, 인벤, 82쿡 — lists that show comment counts
 * or are full of everyday arguments.
 */
export const SOURCES: Source[] = [
  {
    id: 'ruliweb',
    name: '루리웹',
    url: 'https://bbs.ruliweb.com/best/all',
    parse: parseRuliweb,
  },
  {
    id: 'clien',
    name: '클리앙',
    url: 'https://www.clien.net/service/board/park',
    parse: parseClien,
  },
  {
    id: 'bobae',
    name: '보배드림',
    url: 'https://www.bobaedream.co.kr/list?code=best',
    parse: parseBobae,
  },
  {
    id: 'todayhumor',
    name: '오늘의유머',
    url: 'https://www.todayhumor.co.kr/board/list.php?table=bestofbest',
    parse: parseTodayhumor,
  },
  {
    id: 'inven',
    name: '인벤',
    url: 'https://www.inven.co.kr/board/webzine/2097?my=chu',
    parse: parseInven,
  },
  {
    id: '82cook',
    name: '82쿡',
    url: 'https://www.82cook.com/entiz/enti.php?bn=15',
    parse: parse82cook,
  },
  {
    id: 'trends',
    name: '구글 트렌드',
    url: 'https://trends.google.com/trending/rss?geo=KR',
    parse: parseTrends,
  },
];

/** Topics nobody wants in a light daily reel. The user can add more in settings. */
export const DEFAULT_AVOID = [
  '정치',
  '대통령',
  '국회',
  '의원',
  '민주당',
  '국민의힘',
  '여당',
  '야당',
  '선거',
  '탄핵',
  '사망',
  '숨진',
  '살인',
  '참사',
  '자살',
  // Politics shows up as names and jargon more than as the word itself (2026-12-07 클리앙).
  '여론조사',
  '국정',
  '최고위',
  '사퇴',
  '정권',
  '장관',
  '총리',
  '대선',
  '총선',
  '한준호',
  '윤석열',
  '이재명',
  '김건희',
  '한동훈',
  '정청래',
  '이낙연',
  // Fights that never become a conversation (#277).
  '인종',
  '무슬림',
  '탄압',
  '성매매',
  // Comment-heavy boards (#294) also bring adult bait and gender fights.
  '여혐',
  '남혐',
  'ㅎㅂ',
  '후방',
  '19금',
  '몸매',
  '혐오',
  '페미',
  '젠더',
  '한남',
  '일베',
  '계엄',
  '김어준',
  '유시민',
];

/** True if a title has a word from the list (default: DEFAULT_AVOID). */
export const avoided = (title: string, list: readonly string[] = DEFAULT_AVOID) =>
  list.some((a) => a !== '' && title.includes(a));

/**
 * Old evergreen debates everyone has seen a hundred times (#301, 사용자 "주제가 올드하지 않게").
 * Matched with spaces removed, so "부먹 찍먹" and "부먹찍먹" both count.
 */
export const STALE_DEBATES = [
  '부먹',
  '찍먹',
  '민초',
  '민트초코',
  '깻잎논쟁',
  '깻잎떼',
  '패딩논쟁',
  '새우논쟁',
  '새우껍질',
  '짜장vs짬뽕',
  '짜장짬뽕',
  '탕수육소스',
  '겨울vs여름',
  '여름vs겨울',
  '물냉비냉',
  '물냉vs비냉',
  '고양이vs강아지',
  '강아지vs고양이',
  '깻잎',
];

export const stale = (title: string) => {
  const t = title.replace(/\s+/g, '').toLowerCase();
  return STALE_DEBATES.some((w) => t.includes(w.toLowerCase()));
};
