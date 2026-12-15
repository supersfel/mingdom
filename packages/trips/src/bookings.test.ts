import { describe, expect, it } from 'vitest';
import { bookingScope, mergeBookings, type TripBooking } from './bookings.ts';

const flight: TripBooking = {
  id: 'flight',
  kind: 'flight',
  title: '트리니티항공 인천 ↔ 나고야 왕복',
  what: '항공권',
  from: '2027-01-12',
  to: '2027-01-16',
  fromTime: '08:00',
  toTime: '10:55',
};
const apa: TripBooking = {
  id: 'apa',
  kind: 'stay',
  title: '아파 호텔 나고야에키마에',
  what: '숙소 2박',
  from: '2027-01-12',
  to: '2027-01-14',
  night: 'nagoya',
  stayId: 'apa-ekimae',
  detail: '트윈룸 (금연) · 아고다',
};

describe('예약은 알아서 (사용자 2026-12-14 "미리 낸 돈도 너가 알잖아")', () => {
  it('shows what I already know without anything saved', () => {
    const out = mergeBookings([apa, flight], []);
    expect(out.map((b) => b.key)).toEqual(['apa', 'flight']);
    expect(out[0]).toMatchObject({
      kind: 'stay',
      night: 'nagoya',
      detail: '트윈룸 (금연) · 아고다',
    });
    expect(out[0]!.number).toBeUndefined();
  });

  it('adds a saved booking number to the known booking instead of listing it twice', () => {
    const out = mergeBookings(
      [apa],
      [
        {
          id: 'e1',
          scope: bookingScope(apa),
          title: '아파 호텔 나고야에키마에',
          body: '예약번호 1810\n객실 트윈룸',
          url: 'https://example.com/b',
          time: '2027-01-12~2027-01-14',
        },
      ],
    );
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ number: '1810', url: 'https://example.com/b', entryId: 'e1' });
  });

  it('lists other saved bookings too, by date', () => {
    const out = mergeBookings(
      [flight],
      [
        {
          id: 'e2',
          scope: 'booking:gero',
          title: '스이메이칸',
          body: '예약번호 77\n객실 화실',
          url: '',
          time: '2027-01-14~2027-01-15',
        },
        {
          id: 'e3',
          scope: 'booking:other',
          title: '시라카와고 버스투어',
          body: '',
          url: '',
          time: '2027-01-13~',
        },
      ],
    );
    expect(out.map((b) => b.title)).toEqual([
      '트리니티항공 인천 ↔ 나고야 왕복',
      '시라카와고 버스투어',
      '스이메이칸',
    ]);
    expect(out[2]).toMatchObject({ kind: 'stay', night: 'gero', number: '77', detail: '화실' });
    expect(out[1]).toMatchObject({ kind: 'other', what: '시라카와고 버스투어' });
  });

  it('uses the booking id as scope when it is not a night', () => {
    expect(bookingScope(flight)).toBe('booking:flight');
    expect(bookingScope(apa)).toBe('booking:nagoya');
  });
});

describe('dates live in the body (time only takes HH:MM)', () => {
  it('reads 날짜 from the body and keeps it out of the detail', () => {
    const [v] = mergeBookings(
      [],
      [
        {
          id: 'x',
          scope: 'booking:gero',
          title: '스이메이칸',
          body: '날짜 2027-01-14~2027-01-15\n예약번호 77',
          url: '',
          time: '',
        },
      ],
    );
    expect(v).toMatchObject({ from: '2027-01-14', to: '2027-01-15', number: '77' });
    expect(v?.detail ?? '').not.toContain('날짜');
  });
});

describe('bookingsOn (그날 예약한 것, 2026-12-15 시안)', () => {
  it('lists what starts or ends that day, in time order, with a short line each', async () => {
    const { bookingsOn } = await import('./bookings.ts');
    const list = [
      {
        id: 'f',
        kind: 'flight',
        title: '인천 ↔ 나고야',
        what: '항공권',
        from: '2027-01-12',
        to: '2027-01-16',
        fromTime: '08:00',
        toTime: '10:55',
      },
      {
        id: 's',
        kind: 'stay',
        title: '아파 호텔',
        what: '숙소',
        from: '2027-01-12',
        to: '2027-01-14',
        fromTime: '15:00',
        toTime: '10:00',
      },
      {
        id: 't',
        kind: 'train',
        title: '특급 히다 5호 나고야 → 게로',
        what: '기차',
        from: '2027-01-14',
        to: '2027-01-14',
        fromTime: '09:39',
        toTime: '11:29',
        seat: '6호차 7번 A·B석',
      },
    ] as const;
    expect(bookingsOn(list, '2027-01-14').map((b) => b.line)).toEqual([
      '특급 히다 5호 나고야 → 게로 · 09:39 → 11:29',
      '아파 호텔 · 체크아웃 10:00',
    ]);
    expect(bookingsOn(list, '2027-01-14')[0]!.seat).toBe('6호차 7번 A·B석');
    expect(bookingsOn(list, '2027-01-12').map((b) => b.line)).toEqual([
      '인천 ↔ 나고야 · 출발 08:00',
      '아파 호텔 · 체크인 15:00',
    ]);
    expect(bookingsOn(list, '2027-01-13')).toEqual([]);
  });
});
