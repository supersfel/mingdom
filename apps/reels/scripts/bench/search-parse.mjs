/** Pure parts of search.mjs. */
const UNIT = { 천: 1e3, 만: 1e4, 억: 1e8 };

/** '조회수 4.3천회' → 4300; undefined without a number. */
export function viewCount(text) {
  const m = /([\d,.]+)\s*([천만억]?)/.exec(text);
  const n = m && Number(m[1].replaceAll(',', ''));
  return m && !Number.isNaN(n) ? Math.round(n * (UNIT[m[2]] ?? 1)) : undefined;
}

/** Videos of 4~20 minutes uploaded this month: old hits would hide how new ones do. */
export const searchUrl = (word) =>
  `https://www.youtube.com/results?${new URLSearchParams({ search_query: word, sp: 'EgYIBBABGAM=' })}`;

export function summary(texts) {
  const views = texts
    .map(viewCount)
    .filter((n) => n !== undefined)
    .sort((a, b) => a - b);
  if (!views.length) return '0편';
  const mid = views.length / 2;
  const median = (views[Math.floor(mid)] + views[Math.ceil(mid) - 1]) / 2;
  const hits = views.filter((n) => n >= 10_000).length;
  return `${views.length}편 · 중앙값 ${Math.round(median).toLocaleString('en-US')}회 · 1만 회 넘음 ${Math.round((100 * hits) / views.length)}%`;
}
