import { describe, expect, it } from 'vitest';
import { mergeBookings, type TripBooking } from './bookings.ts';
import { matchPrepaid, prepaidLabel, withTypedAmounts } from './prepaid.ts';

const known: TripBooking[] = [
  {
    id: 'flight',
    kind: 'flight',
    title: '트리니티항공 인천 ↔ 나고야 왕복',
    what: '항공권',
    from: '2027-01-12',
    to: '2027-01-16',
    estimate: { krw: 840000, basis: '어림' },
  },
  {
    id: 'tour',
    kind: 'tour',
    title: '시라카와고 & 히다 다카야마 버스투어',
    what: '버스투어',
    from: '2027-01-13',
    to: '2027-01-13',
    estimate: { krw: 90264, basis: '상품 페이지' },
  },
  {
    id: 'go',
    kind: 'train',
    title: '특급 히다 5호 나고야 → 게로',
    what: '기차 (갈 때)',
    from: '2027-01-14',
    to: '2027-01-14',
    paid: { jpy: 9880, basis: '메일', on: '2026-12-15' },
  },
  {
    id: 'back',
    kind: 'train',
    title: '특급 히다 6호 게로 → 나고야',
    what: '기차 (올 때)',
    from: '2027-01-15',
    to: '2027-01-15',
    paid: { jpy: 9400, basis: '메일', on: '2026-12-15' },
  },
];
const mine = (title: string, over: { body?: string; url?: string; id?: string } = {}) => ({
  id: 'e1',
  scope: 'booking:other',
  title,
  body: '',
  url: 'https://example.com/r',
  time: '',
  ...over,
});
const typed = (id: string, title: string, body = '₩1000') => ({ id, title, body });

describe('mergeBookings: my own entry for a booking the app already knows (#737)', () => {
  it('joins it by name instead of showing two cards, keeping my link, number and notes', () => {
    const list = mergeBookings(known, [
      mine('시라카와고 버스투어', { body: '예약번호 77\n객실 창가 자리' }),
    ]);
    expect(list).toHaveLength(known.length);
    expect(list.find((b) => b.key === 'tour')).toMatchObject({
      url: 'https://example.com/r',
      number: '77',
      entryId: 'e1',
      detail: '창가 자리',
    });
  });

  it('stays separate when the name fits two bookings, says more, or is one bare word', () => {
    for (const t of ['특급 히다', '시라카와고 버스투어 점심', '버스투어'])
      expect(mergeBookings(known, [mine(t)]), t).toHaveLength(known.length + 1);
  });

  it('stays separate on another date, and when that booking already has my entry', () => {
    const other = mine('시라카와고 버스투어', { body: '날짜 2027-01-15~2027-01-15' });
    expect(mergeBookings(known, [other])).toHaveLength(known.length + 1);
    const own = { ...mine('투어'), id: 'e0', scope: 'booking:tour' };
    expect(mergeBookings(known, [own, mine('시라카와고 버스투어')])).toHaveLength(known.length + 1);
  });
});

describe('matchPrepaid (#737)', () => {
  const views = mergeBookings(known, []);

  it('gives a typed amount to its booking, by label, older name or short name', () => {
    const tour = views.find((b) => b.key === 'tour')!;
    for (const t of [prepaidLabel(tour), '시라카와고 버스투어'])
      expect(matchPrepaid(views, [typed('a', t)]).get('tour')?.id, t).toBe('a');
    expect(matchPrepaid(views, [typed('a', '항공권 (인천↔나고야 왕복)')]).get('flight')?.id).toBe(
      'a',
    );
  });

  it('uses each amount once, one per booking, the exact label first: the rest stay as own rows', () => {
    const exact = prepaidLabel(views.find((b) => b.key === 'flight')!);
    const got = matchPrepaid(views, [typed('bag', '항공 수하물'), typed('fly', exact)]);
    expect([...got].map(([k, e]) => [k, e.id])).toEqual([['flight', 'fly']]);
    expect(matchPrepaid(views, [typed('a', '특급 히다')]).size).toBe(0);
  });
});

describe('withTypedAmounts (#737)', () => {
  const views = mergeBookings(known, []);

  it('shows what I typed as paid on the booking, over the estimate', () => {
    const list = withTypedAmounts(views, [
      typed('a', '항공권', '₩790000'),
      typed('b', '시라카와고 버스투어', '12000'),
    ]);
    expect(list.find((b) => b.key === 'flight')?.paid).toMatchObject({ krw: 790000 });
    expect(list.find((b) => b.key === 'tour')?.paid).toMatchObject({ jpy: 12000 });
  });

  it('keeps the known payment (day, basis) when the amount is the same or unreadable', () => {
    const same = withTypedAmounts(views, [typed('a', '특급 히다 5호 나고야 → 게로', '9880')]);
    expect(same.find((b) => b.key === 'go')?.paid).toEqual(known[2]!.paid);
    const odd = withTypedAmounts(views, [typed('a', '항공권', '???')]);
    expect(odd.find((b) => b.key === 'flight')?.paid).toBeUndefined();
  });
});
