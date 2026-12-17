import type { BookingView } from './bookings.ts';

export interface UpcomingPayment {
  key: string;
  title: string;
  on: string;
  amount: string;
  card: string;
  how: string;
}

/**
 * Money still to go out, soonest first, with the card it goes on (사용자 2026-12-17 "어떤 카드로
 * 얼마씩 나가? 충전해 놔야 하는 곳은?"). A payment drops off the day after it is charged.
 */
export function upcomingPayments(list: readonly BookingView[], today: string): UpcomingPayment[] {
  return list
    .flatMap((b) =>
      b.charge && b.charge.on >= today ? [{ key: b.key, title: b.title, ...b.charge }] : [],
    )
    .sort((a, b) => a.on.localeCompare(b.on));
}
