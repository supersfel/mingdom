import type { StayNight } from './stays.ts';

/**
 * Something already booked and paid for, known from the chat (사용자 2026-12-14: "미리 낸 돈도 너가
 * 알잖아"). Shown as 예약 완료 everywhere without a tap: the night group, the 메모 tab and the
 * 미리 낸 돈 list. Booking numbers stay out of the repo; the user adds one on our server if wanted.
 */
/** A link worth having at the counter: lookup/change, how to pick up tickets (사용자 2026-12-15). */
export interface BookingLink {
  label: string;
  url: string;
}

export interface TripBooking {
  id: string;
  kind: 'flight' | 'stay' | 'train' | 'tour';
  /** Full name, e.g. "아파 호텔 나고야에키마에". */
  title: string;
  /** What it is in a word or two, for money lists: "항공권", "숙소 2박". */
  what: string;
  from: string;
  to: string;
  fromTime?: string;
  /** Same-day ride: arrival. Stay: check-out. Round trip flight: the way back's departure (#660). */
  toTime?: string;
  /** One line: room, airline legs, booking site. */
  detail?: string;
  /** Seats, shown big ("6호차 7번 A·B석"). */
  seat?: string;
  /** Booking number, when known from the mail (useless without the PIN, 사용자 2026-12-15). */
  number?: string;
  night?: StayNight['id'];
  stayId?: string;
  /**
   * What it probably cost, until the real amount is typed (사용자 2026-12-14: "이미지랑 숙소에 가격 다
   * 있잖아"). Always shown as 예상 with where the figure came from.
   */
  /** `on`: the day it is (or will be) charged, YYYY-MM-DD, for the 지출 history (#539). */
  estimate?: { krw: number; basis: string; on?: string };
  /** What was actually paid, from the confirmation mail or booking page. Not an estimate. */
  paid?: PaidAmount;
  /** What to do on the day, in order (사용자 2026-12-15 "당일에 역에서 뭐 해야 하는지"). */
  steps?: string[];
  links?: BookingLink[];
  /** Where it was booked ("아고다", "JR서일본"); `other` = not the usual account (#576). */
  site?: string;
  account?: { other: boolean };
  /** Last day to cancel for free (YYYY-MM-DD), or no refund at all. */
  cancel?: { freeUntil: string } | { none: true };
  /** Money still to go out (YYYY-MM-DD), how and on which card (사용자 2026-12-17). */
  charge?: Charge;
}

/** A booking saved on our server (scope `booking:<night|id|other>`). */
export interface SavedBooking {
  id: string;
  scope: string;
  title: string;
  body: string;
  url: string;
  time: string;
}

export interface BookingView {
  /** Stable key: the known booking's id, else the saved entry's id. */
  key: string;
  kind: 'flight' | 'stay' | 'train' | 'tour' | 'other';
  title: string;
  what: string;
  from: string;
  to: string;
  fromTime?: string;
  toTime?: string;
  detail?: string;
  seat?: string;
  night?: StayNight['id'];
  stayId?: string;
  number?: string;
  url?: string;
  /** The saved entry behind it, if any (for removing or adding a number). */
  entryId?: string;
  /** `on`: the day it is (or will be) charged, YYYY-MM-DD, for the 지출 history (#539). */
  estimate?: { krw: number; basis: string; on?: string };
  paid?: PaidAmount;
  steps?: string[];
  links?: BookingLink[];
  /** Where it was booked ("아고다", "JR서일본"); `other` = not the usual account (#576). */
  site?: string;
  account?: { other: boolean };
  /** Last day to cancel for free (YYYY-MM-DD), or no refund at all. */
  cancel?: { freeUntil: string } | { none: true };
  /** Money still to go out (YYYY-MM-DD), how and on which card (사용자 2026-12-17). */
  charge?: Charge;
}

/** Paid in yen (JR) or in won (아고다 원화 결제, #573). */
export interface Charge {
  on: string;
  amount: string;
  card: string;
  how: string;
}

export type PaidAmount = ({ jpy: number; krw?: never } | { krw: number; jpy?: never }) & {
  basis: string;
  on?: string;
};

/** The paid amount with its currency. */
export function paidMoney(p: PaidAmount): { cur: 'JPY' | 'KRW'; n: number } {
  return p.krw !== undefined ? { cur: 'KRW', n: p.krw } : { cur: 'JPY', n: p.jpy };
}

export const BOOKING_PREFIX = 'booking:';

const numberOf = (body: string) => /예약번호 (\S+)/.exec(body)?.[1];
/** "날짜 2027-01-12~2027-01-14" in the body; older entries kept it in time. */
const datesOf = (e: SavedBooking) =>
  (/^날짜 (\S*)$/m.exec(e.body)?.[1] ?? (e.time.includes('~') ? e.time : '')).split('~');
const detailOf = (body: string) =>
  body
    .split('\n')
    .filter((l) => l && !l.startsWith('예약번호') && !l.startsWith('날짜 '))
    .map((l) => l.replace(/^(객실|예약) /, ''))
    .join(' · ');

/** Where a known booking's own saved entry lives. */
export const bookingScope = (b: Pick<TripBooking, 'id' | 'night'>) =>
  `${BOOKING_PREFIX}${b.night ?? b.id}`;

const words = (title: string) => title.split(/[\s&·,()/]+/).filter(Boolean);

/**
 * The one booking a shorter name of mine means: "시라카와고 버스투어" is "시라카와고 & 히다 다카야마
 * 버스투어" (#737). Two words or more, all of them in the title; if it fits two bookings, none.
 */
export function namedBooking<T extends { title: string }>(
  name: string,
  list: readonly T[],
): T | undefined {
  const mine = words(name);
  if (mine.length < 2) return undefined;
  const fits = list.filter((b) => {
    const title = words(b.title);
    return mine.every((w) => title.includes(w));
  });
  return fits.length === 1 ? fits[0] : undefined;
}

/**
 * Known bookings and saved ones as one list, oldest first. A saved entry in a known booking's scope
 * adds its booking number and link to it instead of showing twice. So does one I saved as "다른 예약"
 * under a shorter name of the same booking, unless its date says otherwise (#737).
 */
export function mergeBookings(
  known: readonly TripBooking[],
  saved: readonly SavedBooking[],
): BookingView[] {
  const used = new Set<string>();
  const own = new Map(known.map((k) => [k.id, saved.find((s) => s.scope === bookingScope(k))]));
  const named = new Map<string, SavedBooking>();
  for (const e of saved) {
    if (e.scope !== `${BOOKING_PREFIX}other`) continue;
    const k = namedBooking(e.title, known);
    const from = datesOf(e)[0];
    if (!k || own.get(k.id) || named.has(k.id) || (from && from !== k.from)) continue;
    named.set(k.id, e);
  }
  const out: BookingView[] = known.map((k) => {
    const mine = named.get(k.id);
    const e = own.get(k.id) ?? mine;
    if (e) used.add(e.id);
    // What I wrote on my own entry is kept, after what the app knows.
    const detail = [k.detail, mine && detailOf(mine.body)].filter(Boolean).join(' · ');
    const number = (e ? numberOf(e.body) : undefined) ?? k.number;
    return {
      key: k.id,
      kind: k.kind,
      title: k.title,
      what: k.what,
      from: k.from,
      to: k.to,
      ...(k.fromTime ? { fromTime: k.fromTime } : {}),
      ...(k.toTime ? { toTime: k.toTime } : {}),
      ...(detail ? { detail } : {}),
      ...(k.seat ? { seat: k.seat } : {}),
      ...(k.night ? { night: k.night } : {}),
      ...(k.stayId ? { stayId: k.stayId } : {}),
      ...(number ? { number } : {}),
      ...(e?.url ? { url: e.url } : {}),
      ...(e ? { entryId: e.id } : {}),
      ...(k.estimate ? { estimate: k.estimate } : {}),
      ...(k.paid ? { paid: k.paid } : {}),
      ...(k.steps?.length ? { steps: k.steps } : {}),
      ...(k.links?.length ? { links: k.links } : {}),
      ...(k.site ? { site: k.site } : {}),
      ...(k.account ? { account: k.account } : {}),
      ...(k.cancel ? { cancel: k.cancel } : {}),
      ...(k.charge ? { charge: k.charge } : {}),
    };
  });
  for (const e of saved) {
    if (used.has(e.id)) continue;
    const [from = '', to = ''] = datesOf(e);
    const night = e.scope.slice(BOOKING_PREFIX.length);
    const number = numberOf(e.body);
    const detail = detailOf(e.body);
    out.push({
      key: e.id,
      kind: night === 'other' ? 'other' : 'stay',
      title: e.title,
      what: night === 'other' ? e.title : '숙소',
      from,
      to,
      ...(detail ? { detail } : {}),
      ...(night !== 'other' ? { night: night as StayNight['id'] } : {}),
      ...(number ? { number } : {}),
      ...(e.url ? { url: e.url } : {}),
      entryId: e.id,
    });
  }
  return out.sort((a, b) => a.from.localeCompare(b.from) || a.title.localeCompare(b.title));
}

export interface DayBooking {
  id: string;
  kind: TripBooking['kind'];
  /** "특급 히다 5호 나고야 → 게로 · 09:39 → 11:29", "아파 호텔 · 체크인 15:00". */
  line: string;
  seat?: string;
  /** For sorting: the time this happens that day. */
  at: string;
}

/** What was booked for a day — starts and ends — for the "오늘 예약한 것" card. */
export function bookingsOn(list: readonly TripBooking[], date: string): DayBooking[] {
  const out: DayBooking[] = [];
  for (const b of list) {
    const starts = b.from === date;
    const ends = b.to === date && b.to !== b.from;
    if (!starts && !ends) continue;
    const seat = b.seat ? { seat: b.seat } : {};
    if (b.kind === 'stay') {
      if (starts)
        out.push({
          id: b.id,
          kind: b.kind,
          line: `${b.title} · 체크인 ${b.fromTime ?? ''}`.trim(),
          at: b.fromTime ?? '15:00',
        });
      if (ends)
        out.push({
          id: b.id,
          kind: b.kind,
          line: `${b.title} · 체크아웃 ${b.toTime ?? ''}`.trim(),
          at: b.toTime ?? '10:00',
        });
    } else if (b.kind === 'flight') {
      if (starts)
        out.push({
          id: b.id,
          kind: b.kind,
          line: `${b.title} · 출발 ${b.fromTime ?? ''}`.trim(),
          at: b.fromTime ?? '',
        });
      if (ends)
        out.push({
          id: b.id,
          kind: b.kind,
          line: `${b.title} · 돌아오는 편 ${b.toTime ?? ''}`.trim(),
          at: b.toTime ?? '',
        });
    } else if (starts) {
      const time =
        b.fromTime && b.toTime
          ? `${b.fromTime} → ${b.toTime}`
          : b.fromTime
            ? `${b.fromTime} 집합`
            : '';
      out.push({
        id: b.id,
        kind: b.kind,
        line: time ? `${b.title} · ${time}` : b.title,
        at: b.fromTime ?? '',
        ...seat,
      });
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}
