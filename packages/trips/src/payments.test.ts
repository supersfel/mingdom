import { describe, expect, it } from 'vitest';
import { mergeBookings } from './bookings.ts';
import { NAGOYA_2027 as TRIP } from './nagoya-2027.ts';
import { upcomingPayments } from './payments.ts';

const views = mergeBookings(TRIP.bookings!, []);

describe('앞으로 나갈 돈 (사용자 2026-12-17 "어떤 카드로 얼마씩 나가? 충전해 놔야 하는 곳은?")', () => {
  it('lists what is still to be charged, soonest first, with the card', () => {
    const list = upcomingPayments(views, '2026-12-17');
    expect(list.map((p) => p.key)).toEqual(['fugaku', 'apa']);
    expect(list[0]).toMatchObject({
      on: '2027-01-05',
      amount: '최대 ¥41,636 (원화 청구)',
      card: '다른 아고다 계정에 등록한 카드',
      how: '자동 결제',
    });
    expect(list[1]).toMatchObject({
      on: '2027-01-12',
      amount: '¥35,133',
      card: 'VISA',
      how: '체크인 때 호텔에서',
    });
  });
  it('drops a payment once its day has passed', () => {
    expect(upcomingPayments(views, '2027-01-06').map((p) => p.key)).toEqual(['apa']);
  });
});
