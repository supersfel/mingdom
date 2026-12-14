import type { Stay, StayNight } from './stays.ts';

/**
 * A booking pasted as text (a confirmation mail or message, a booking-site link): what could be
 * read from it. Every field is a guess the user checks before saving (사용자 2026-12-14).
 */
export interface ParsedBooking {
  stayId?: string;
  checkIn?: string;
  checkOut?: string;
  number?: string;
  room?: string;
  site?: string;
  url?: string;
}

const SITES: [RegExp, string][] = [
  [/agoda\./, '아고다'],
  [/booking\.com/, '부킹닷컴'],
  [/jalan\.net/, '자란'],
  [/rakuten\./, '라쿠텐'],
  [/expedia\./, '익스피디아'],
  [/trip\.com/, '트립닷컴'],
  [/hotels\.com/, '호텔스닷컴'],
  [/ikyu\.com/, '잇큐'],
  [/knt\.co\.jp/, 'KNT'],
  [/apahotel\.com/, '아파 공식'],
];

const pad = (n: string | number) => String(n).padStart(2, '0');
const norm = (s: string) => s.toLowerCase().replace(/[\s〈〉()（）・·,.\-_/'"]/g, '');

function dates(text: string, year: number): string[] {
  const found: { at: number; iso: string }[] = [];
  const add = (at: number, y: number, m: string, d: string) => {
    const mm = Number(m);
    const dd = Number(d);
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return;
    found.push({ at, iso: `${y}-${pad(mm)}-${pad(dd)}` });
  };
  // Mask URLs so ids inside links are not read as dates.
  const plain = text.replace(/https?:\/\/\S+/g, (u) => ' '.repeat(u.length));
  const taken = new Set<number>();
  for (const m of plain.matchAll(/(\d{4})\s*[년年]\s*(\d{1,2})\s*[월月]\s*(\d{1,2})\s*[일日]?/g)) {
    add(m.index, Number(m[1]), m[2]!, m[3]!);
    for (let i = m.index; i < m.index + m[0].length; i++) taken.add(i);
  }
  for (const m of plain.matchAll(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/g)) {
    if (taken.has(m.index)) continue;
    add(m.index, Number(m[1]), m[2]!, m[3]!);
    for (let i = m.index; i < m.index + m[0].length; i++) taken.add(i);
  }
  for (const m of plain.matchAll(/(\d{1,2})\s*[월月]\s*(\d{1,2})\s*[일日]/g))
    if (!taken.has(m.index)) add(m.index, year, m[1]!, m[2]!);
  for (const m of plain.matchAll(/(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/g))
    if (!taken.has(m.index)) add(m.index, year, m[1]!, m[2]!);
  return [...new Set(found.sort((a, b) => a.at - b.at).map((f) => f.iso))];
}

export function parseBooking(text: string, stays: readonly Stay[], year = 2027): ParsedBooking {
  const out: ParsedBooking = {};
  const url = /https?:\/\/[^\s<>"']+/.exec(text)?.[0];
  if (url) {
    out.url = url;
    const site = SITES.find(([re]) => re.test(url))?.[1];
    if (site) out.site = site;
  }
  const [checkIn, checkOut] = dates(text, year);
  if (checkIn) out.checkIn = checkIn;
  if (checkOut) out.checkOut = checkOut;
  const plain = text.replace(/https?:\/\/\S+/g, ' ');
  const number =
    /(?:예약\s*번호|予約\s*番号|booking\s*(?:id|no\.?|number)|reservation\s*(?:id|no\.?|number)|confirmation\s*(?:no\.?|number))\s*[:：#]?\s*([A-Za-z0-9-]{5,})/i.exec(
      plain,
    )?.[1] ?? /(?<![\d-])\d{8,12}(?![\d-])/.exec(plain)?.[0];
  if (number) out.number = number;
  const room =
    /(트윈룸|더블룸|싱글룸|트리플룸|트윈|더블|싱글|ツイン|ダブル|シングル|twin|double)(?:\s*룸)?(?:\s*[(（][^)）]{1,10}[)）])?/i.exec(
      plain,
    )?.[0];
  if (room) out.room = room.trim();
  const hay = norm(plain);
  let best = { id: '', len: 0 };
  for (const s of stays) {
    // The Japanese name without its area prefix too: '下呂温泉 水明館' → '水明館'.
    for (const name of [s.name, s.short, s.ja, s.ja.split(/\s+/).at(-1), s.en, s.map]) {
      if (!name) continue;
      const n = norm(name);
      if (n.length >= 2 && hay.includes(n) && n.length > best.len)
        best = { id: s.id, len: n.length };
    }
  }
  if (best.id) out.stayId = best.id;
  return out;
}

/** Which night group a check-in date belongs to. */
export function bookingNight(
  checkIn: string,
  nights: readonly StayNight[],
): StayNight['id'] | null {
  return nights.find((n) => n.nights.includes(checkIn))?.id ?? null;
}
