/**
 * List-page parsers. Only a post's title, link and like count are read: no body text, images,
 * or nicknames are kept (ADR 0008).
 */
export interface Post {
  source: string;
  title: string;
  url: string;
  /** Likes (communities) or search volume (trends): only compared within one source. */
  score: number;
  /** Comments on the post, where the list shows them: the best sign people are arguing (#294). */
  comments?: number;
  /** Headlines that explain a search trend. */
  related?: string[];
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  '#39': "'",
};

/** Turns HTML text into plain text: entities decoded, tags dropped, spaces squeezed. */
export function text(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e.startsWith('#x')) return String.fromCodePoint(parseInt(e.slice(2), 16));
      if (e.startsWith('#') && !(e in ENTITIES)) return String.fromCodePoint(Number(e.slice(1)));
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

const num = (s: string | undefined) => Number((s ?? '').replace(/[^\d]/g, '')) || 0;

/** Cuts a page into chunks that each start at `marker`, dropping what comes before the first one. */
const chunks = (html: string, marker: string) => html.split(marker).slice(1);

export function parseRuliweb(html: string): Post[] {
  const out: Post[] = [];
  for (const row of chunks(html, '<tr class="table_body')) {
    const href = /class="subject_link[^"]*"\s+href="([^"?]+)/.exec(row)?.[1];
    // Top rows use <strong>, the rest <span>.
    const title = /<(strong|span) class="text_over">([\s\S]*?)<\/\1>/.exec(row)?.[2];
    if (!href || !title) continue;
    out.push({
      source: '루리웹',
      title: text(title),
      url: new URL(href, 'https://bbs.ruliweb.com').href,
      score: num(/<td class="recomd">([\s\S]*?)<\/td>/.exec(row)?.[1]),
    });
  }
  return out;
}

export function parseClien(html: string): Post[] {
  const out: Post[] = [];
  for (const row of chunks(html, 'data-role="list-row"')) {
    const href = /class="list_subject"\s+href="(\/service\/board\/[^"?]+)/.exec(row)?.[1];
    const title = /class="subject_fixed"[^>]*title="([^"]*)"/.exec(row)?.[1];
    if (!href || !title) continue;
    out.push({
      source: '클리앙',
      title: text(title),
      url: new URL(href, 'https://www.clien.net').href,
      score: num(/data-role="list-like-count"><span>(\d+)/.exec(row)?.[1]),
    });
  }
  return out;
}

export function parseBobae(html: string): Post[] {
  const out: Post[] = [];
  for (const row of chunks(html, '<tr itemscope')) {
    const m = /class="bsubject"[^>]*href="[^"]*No=(\d+)[^"]*"[^>]*>([^<]+)<\/a>/.exec(row);
    if (!m) continue;
    out.push({
      source: '보배드림',
      title: text(m[2]!),
      url: `https://www.bobaedream.co.kr/view?code=best&No=${m[1]}`,
      score: num(/<td class="recomm">[\s\S]*?<font[^>]*>(\d+)/.exec(row)?.[1]),
    });
  }
  return out;
}

export function parseTrends(xml: string): Post[] {
  const out: Post[] = [];
  for (const item of chunks(xml, '<item>')) {
    const title = /<title>([\s\S]*?)<\/title>/.exec(item)?.[1];
    if (!title) continue;
    const related = [...item.matchAll(/<ht:news_item_title>([\s\S]*?)<\/ht:news_item_title>/g)].map(
      (m) => text(m[1]!),
    );
    const link = /<ht:news_item_url>([\s\S]*?)<\/ht:news_item_url>/.exec(item)?.[1];
    out.push({
      source: '구글 트렌드',
      title: text(title),
      url: link ? text(link) : 'https://trends.google.com/trending?geo=KR',
      score: num(/<ht:approx_traffic>([\s\S]*?)<\/ht:approx_traffic>/.exec(item)?.[1]),
      related,
    });
  }
  return out;
}

/** 오늘의유머 베스트오브베스트. Its politics board (sisa) is skipped: fights, not talks. */
export function parseTodayhumor(html: string): Post[] {
  const out: Post[] = [];
  for (const row of chunks(html, '<tr class="view ')) {
    if (row.startsWith('list_tr_sisa')) continue;
    const m =
      /<td class="subject"><a href="\/board\/view\.php\?table=bestofbest&no=(\d+)[^"]*"[^>]*>([\s\S]*?)<\/a>/.exec(
        row,
      );
    if (!m) continue;
    out.push({
      source: '오늘의유머',
      title: text(m[2]!),
      url: `https://www.todayhumor.co.kr/board/view.php?table=bestofbest&no=${m[1]}`,
      score: num(/<td class="oknok">([\s\S]*?)<\/td>/.exec(row)?.[1]),
      comments: num(/list_memo_count_span'>\s*\[(\d+)\]/.exec(row)?.[1]),
    });
  }
  return out;
}

/** 인벤 오픈이슈갤러리: score is the comment count. */
export function parseInven(html: string): Post[] {
  const out: Post[] = [];
  for (const row of chunks(html, 'class="subject-link"')) {
    const m =
      /^\s*href="(https:\/\/www\.inven\.co\.kr\/board\/webzine\/2097\/\d+)[^"]*">([\s\S]*?)<\/a>/.exec(
        row,
      );
    if (!m) continue;
    const title = text(m[2]!.replace(/<span class="category">[\s\S]*?<\/span>/, ''));
    // The count sits right after the link, before the row ends.
    const comments = num(/class="con-comment">\[(\d+)\]/.exec(row.split('</tr>')[0]!)?.[1]);
    out.push({ source: '인벤', title, url: m[1]!, score: comments, comments });
  }
  return out;
}

/** 82쿡 자유게시판 (생활 고민이 많은 곳): newest first, score is views. Notices skipped. */
export function parse82cook(html: string): Post[] {
  const out: Post[] = [];
  for (const row of chunks(html, '<tr')) {
    if (row.startsWith(' class="noticeList"')) continue;
    const m = /<td class="title"><a\s+href="read\.php\?bn=15&num=(\d+)[^"]*">([\s\S]*?)<\/a>/.exec(
      row,
    );
    if (!m) continue;
    const cells = [...row.matchAll(/<td class="numbers">([\d,]+)<\/td>/g)];
    out.push({
      source: '82쿡',
      title: text(m[2]!),
      url: `https://www.82cook.com/entiz/read.php?bn=15&num=${m[1]}`,
      score: num(cells.at(-1)?.[1]),
    });
  }
  return out;
}
