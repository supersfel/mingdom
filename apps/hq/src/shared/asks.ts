/**
 * The ask list (#325, label needs:user): things only the user can do. One fixed shape so hq and
 * the phone show it cleanly (#448):
 *
 *   ## 지금 해 주실 일      - [ ] …   (urgent first; hq home + phone alerts)
 *   ## 나중에 해도 되는 일   - [ ] …   (counted only)
 *   ## 끝난 일              - [x] … — 2026-12-14   (latest 5)
 *
 * Edited only through `pnpm --filter hq asks add|done|tidy`, never by hand.
 */

export interface Ask {
  text: string;
  date?: string;
}
export interface AskList {
  now: Ask[];
  later: Ask[];
  done: Ask[];
}
export type Section = 'now' | 'later';

const HEAD = { now: '## 지금 해 주실 일', later: '## 나중에 해도 되는 일', done: '## 끝난 일' };
const DONE_KEEP = 5;
const ITEM = /^\s*[-*]\s+\[([ xX])\]\s+(.+?)\s*$/;
const DATED = /\s+—\s+(\d{4}-\d{2}-\d{2})$/;
const LATER_PREFIX = /^\((나중|나중에)\)\s*/;

const key = (t: string) => t.replace(/\s+/g, ' ').trim();

export function parseAsks(body: string): AskList {
  const out: AskList = { now: [], later: [], done: [] };
  let section: 'now' | 'later' | 'done' | null = null;
  for (const line of body.slice(0, 20_000).split(/\r?\n/)) {
    const h = /^#{1,6}\s+(.*)$/.exec(line.trim());
    if (h) {
      const title = h[1]!;
      section = title.includes('나중') ? 'later' : title.includes('끝난') ? 'done' : 'now';
      continue;
    }
    const m = ITEM.exec(line);
    if (!m) continue;
    let text = m[2]!;
    if (text.startsWith('--')) continue; // a CLI flag that slipped in, not an ask (#625)
    let date: string | undefined;
    const d = DATED.exec(text);
    if (d) {
      date = d[1];
      text = text.slice(0, d.index);
    }
    if (m[1] !== ' ') {
      out.done.push(date ? { text: key(text), date } : { text: key(text) });
      continue;
    }
    const later = section === 'later' || LATER_PREFIX.test(text);
    (later ? out.later : out.now).push({ text: key(text.replace(LATER_PREFIX, '')) });
  }
  const seen = new Set<string>();
  const uniq = (xs: Ask[]) =>
    xs.filter((x) => (seen.has(x.text) ? false : (seen.add(x.text), true)));
  const done = uniq(out.done);
  return { done, now: uniq(out.now), later: uniq(out.later) };
}

export function renderAsks(a: AskList): string {
  const open = (xs: Ask[]) => (xs.length ? xs.map((x) => `- [ ] ${x.text}`).join('\n') : '없어요');
  const done = a.done
    .slice(0, DONE_KEEP)
    .map((x) => `- [x] ${x.text}${x.date ? ` — ${x.date}` : ''}`)
    .join('\n');
  return [
    '사용자만 할 수 있는 일을 모아 두는 곳이에요. "지금" 항목은 hq 홈 맨 위와 폰 알림으로 가요.',
    '',
    HEAD.now,
    open(a.now),
    '',
    HEAD.later,
    open(a.later),
    '',
    `${HEAD.done} (최근 ${DONE_KEEP}개)`,
    done || '없어요',
    '',
    '> Claude가 `pnpm --filter hq asks add|done|tidy`로 관리해요. 직접 체크하셔도 다음 정리 때 끝난 일로 옮겨져요.',
    '',
  ].join('\n');
}

export const tidyAsks = (body: string) => renderAsks(parseAsks(body));

export function addAsk(a: AskList, text: string, where: Section = 'now'): AskList {
  const t = key(text);
  if (!t || t.startsWith('--')) return a; // a stray CLI flag is never an ask (#625)
  if ([...a.now, ...a.later].some((x) => x.text === t)) return a;
  return { ...a, [where]: [...a[where], { text: t }] };
}

export function doneAsk(a: AskList, match: string, date: string): AskList {
  const hit = (x: Ask) => x.text.includes(match);
  const item = a.now.find(hit) ?? a.later.find(hit);
  if (!item) throw new Error(`no open ask matches "${match}"`);
  return {
    now: a.now.filter((x) => x !== item),
    later: a.later.filter((x) => x !== item),
    done: [{ text: item.text, date }, ...a.done],
  };
}

export function moveAsk(a: AskList, match: string, to: Section): AskList {
  const from: Section = to === 'now' ? 'later' : 'now';
  const item = a[from].find((x) => x.text.includes(match));
  if (!item) throw new Error(`no ${from} ask matches "${match}"`);
  return { ...a, [from]: a[from].filter((x) => x !== item), [to]: [...a[to], item] };
}

/** CLI args for scripts/asks.ts. pnpm passes flags first (`add --later "…"`), so read them anywhere (#625). */
export function parseAsksArgs(argv: string[]): { cmd: string; text: string; later: boolean } {
  const [cmd = '', ...rest] = argv;
  const later = rest.includes('--later');
  const text = rest
    .filter((x) => !x.startsWith('--'))
    .join(' ')
    .trim();
  return { cmd, text, later };
}
