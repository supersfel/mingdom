import { namedBooking, paidMoney, type BookingView } from './bookings.ts';
import { parseSpend } from './spend.ts';

/** How a booking's typed amount is titled: "숙소 (첫 2박) · 아파 호텔 …". */
export const prepaidLabel = (b: Pick<BookingView, 'kind' | 'title' | 'what'>) =>
  b.kind === 'other' ? b.title : `${b.what} · ${b.title}`;

/** "항공권 (인천↔나고야 왕복)" is the ticket; "항공 수하물" is something else bought on top. */
const isTicket = (title: string) =>
  /^항공/.test(title) && !/수하물|짐|좌석|기내식|보험/.test(title);

/**
 * Which typed amount belongs to which booking (by its key). Each amount is used once and each booking
 * takes one, the exact label first, so nothing I typed is counted without being listed (#737).
 */
export function matchPrepaid<T extends { title: string }>(
  views: readonly BookingView[],
  typed: readonly T[],
): Map<string, T> {
  const out = new Map<string, T>();
  const left = new Set(typed);
  const pass = (find: (title: string, free: BookingView[]) => BookingView | undefined) => {
    for (const e of left) {
      const b = find(
        e.title,
        views.filter((v) => !out.has(v.key)),
      );
      if (!b) continue;
      out.set(b.key, e);
      left.delete(e);
    }
  };
  pass((title, free) => free.find((b) => title === prepaidLabel(b)));
  // Typed before the rows were renamed: "항공권 (인천↔나고야 왕복)", "숙소 · 아파 호텔 …".
  pass((title, free) =>
    free.find((b) => (b.kind === 'flight' ? isTicket(title) : title.includes(b.title))),
  );
  pass((title) => {
    const b = namedBooking(title, views);
    return b && !out.has(b.key) ? b : undefined;
  });
  return out;
}

/** The bookings with what I typed as the paid amount: it beats an estimate or a mail (#737). */
export function withTypedAmounts(
  views: readonly BookingView[],
  typed: readonly { title: string; body: string }[],
): BookingView[] {
  const mine = matchPrepaid(views, typed);
  return views.map((b) => {
    const entry = mine.get(b.key);
    const money = entry ? parseSpend(entry.body) : null;
    if (!money) return b;
    const known = b.paid ? paidMoney(b.paid) : null;
    if (known && known.cur === money.cur && known.n === money.n) return b;
    return {
      ...b,
      paid: {
        ...(money.cur === 'KRW' ? { krw: money.n } : { jpy: money.n }),
        basis: '지출에 직접 적은 금액',
        ...(b.paid?.on ? { on: b.paid.on } : {}),
      },
    };
  });
}
