import { parseBobae, parseClien, parseRuliweb, parseTrends, type Post } from './parse.ts';

export interface Source {
  id: string;
  name: string;
  url: string;
  parse: (html: string) => Post[];
}

/**
 * Where hot topics are read from (ADR 0008, robots.txt checked 2026-12-07). One list page each.
 * Left out: DC·FMKorea·Instiz (block AI bots), Nate Pann (blocks all bots),
 * theqoo (shuts out every Anthropic crawler by name), Ppomppu (answers bots with 403).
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
