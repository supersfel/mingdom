import { describe, expect, it } from 'vitest';
import { parseBooking, bookingNight } from './booking.ts';
import { STAYS, STAY_NIGHTS } from './stays.ts';

describe('parseBooking (사용자 2026-12-14: 예약 넣기 편하게)', () => {
  it('reads an Agoda confirmation: hotel, dates, booking number, site', () => {
    const text = `고객님의 예약은 확정되었습니다
예약 번호 1810134848
2027년 1월 12일 (화) 체크인 → 2027년 1월 14일 (목) 체크아웃 1 객실
APA Hotel Nagoya Ekimae 트윈룸 (금연)
https://www.agoda.com/trips/shared/b51f5359-d4a1-4068-b46f-af5f6e5c757a`;
    const b = parseBooking(text, STAYS);
    expect(b).toMatchObject({
      stayId: 'apa-ekimae',
      checkIn: '2027-01-12',
      checkOut: '2027-01-14',
      number: '1810134848',
      site: '아고다',
      url: 'https://www.agoda.com/trips/shared/b51f5359-d4a1-4068-b46f-af5f6e5c757a',
    });
  });

  it('takes just a link, and Japanese or Korean hotel names', () => {
    expect(parseBooking('https://www.jalan.net/yad341332 ', STAYS)).toMatchObject({
      site: '자란',
      url: 'https://www.jalan.net/yad341332',
    });
    expect(parseBooking('水明館 1/14〜1/15 予約番号: AB12345', STAYS)).toMatchObject({
      stayId: 'suimeikan',
      checkIn: '2027-01-14',
      checkOut: '2027-01-15',
      number: 'AB12345',
    });
    expect(parseBooking('다이와 로이넷 예약했어요', STAYS).stayId).toBe('daiwa-taiko');
  });

  it('finds the night group from the check-in date', () => {
    expect(bookingNight('2027-01-12', STAY_NIGHTS)).toBe('nagoya');
    expect(bookingNight('2027-01-14', STAY_NIGHTS)).toBe('gero');
    expect(bookingNight('2027-01-15', STAY_NIGHTS)).toBe('last');
    expect(bookingNight('2027-02-01', STAY_NIGHTS)).toBeNull();
  });
});
