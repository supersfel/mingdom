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
];
