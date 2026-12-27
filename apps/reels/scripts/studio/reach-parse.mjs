/** Reads the text of Studio's reach page (#916). YouTube's API has no impressions or click rate. */

/** Below this many impressions one click moves the rate by 0.1 points or more. */
const ENOUGH_IMPRESSIONS = 1000;

const UNITS = { 천: 1e3, 만: 1e4, 억: 1e8 };

function number(s) {
  const m = /^([\d,.]+)\s*([천만억])?$/.exec(s ?? '');
  if (!m) return null;
  return Math.round(Number(m[1].replaceAll(',', '')) * (UNITS[m[2]] ?? 1));
}
const percent = (s) => (/^[\d.]+%$/.test(s ?? '') ? parseFloat(s) : null);

export function parseReach(text) {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  // The first hit is the total; the same label comes again lower down with an older count.
  const after = (label) => lines[lines.indexOf(label) + 1];
  const has = (label) => lines.includes(label);
  const impressions = has('썸네일 노출수') ? number(after('썸네일 노출수')) : null;
  if (impressions === null) return null;

  const sources = [];
  const from = lines.indexOf('시청자가 이 동영상을 찾은 경로');
  if (from >= 0)
    for (let i = from + 2; percent(lines[i + 1]) !== null; i += 2)
      sources.push([lines[i], percent(lines[i + 1])]);

  const clicked = '노출에서 발생한 유효 조회수';
  const watched = after('평균 시청 지속 시간');
  return {
    impressions,
    views: has('조회수') ? number(after('조회수')) : null,
    ctr: has('썸네일 클릭률') ? percent(after('썸네일 클릭률')) : null,
    clicked: has(clicked) ? number(after(clicked)) : null,
    watched: has('평균 시청 지속 시간') && /^\d+(:\d+)+$/.test(watched) ? watched : null,
    sources,
  };
}

export function reachLine(name, r) {
  const parts = [`노출 ${r.impressions.toLocaleString('en-US')}`];
  if (r.ctr !== null) parts.push(`클릭률 ${r.ctr}%`);
  if (r.views !== null) parts.push(`조회 ${r.views.toLocaleString('en-US')}`);
  if (r.clicked !== null && r.watched) parts.push(`노출에서 온 ${r.clicked}회는 평균 ${r.watched}`);
  if (r.sources.length) parts.push(`유입 ${r.sources.map(([k, v]) => `${k} ${v}%`).join(', ')}`);
  const early = r.impressions < ENOUGH_IMPRESSIONS ? ' (노출이 적어 클릭률로 판단하기 일러요)' : '';
  return `${name}: ${parts.join(' · ')}${early}`;
}
