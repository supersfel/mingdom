import { describe, expect, it } from 'vitest';
import { bookingChips } from './booking-chips.ts';
import { NAGOYA_2027 as TRIP } from './nagoya-2027.ts';
import { mergeBookings } from './bookings.ts';

const view = (id: string) => mergeBookings(TRIP.bookings!, []).find((b) => b.key === id)!;
const chip = (id: string, kind: string, today = '2026-12-17') =>
  bookingChips(view(id), today).find((c) => c.kind === kind);

describe('예약 카드 핵심 칩 (#576, 사용자 2026-12-17 "핵심 정보는 내가 찾기 쉬워야")', () => {
  it('shows Fugaku was booked on the other Agoda account, as a warning', () => {
    expect(chip('fugaku', 'site')).toMatchObject({ value: '아고다 · 다른 계정', tone: 'warn' });
    expect(chip('apa', 'site')).toMatchObject({ value: '아고다', tone: 'plain' });
  });
  it('counts down the free cancellation and says when it is gone', () => {
    expect(chip('fugaku', 'cancel')).toMatchObject({ value: '1/6까지 무료 · D-20', tone: 'info' });
    expect(chip('fugaku', 'cancel', '2027-01-05')?.tone).toBe('warn');
    expect(chip('fugaku', 'cancel', '2027-01-07')?.value).toBe('무료 취소 끝');
    expect(chip('ibis', 'cancel')).toMatchObject({ value: '환불 불가' });
  });
  it('says how and when the money goes', () => {
    expect(chip('ibis', 'pay')?.value).toBe('결제 완료 · 109,880원');
    expect(chip('apa', 'pay')?.value).toBe('1/12 현장 결제 · ¥35,133');
    expect(chip('fugaku', 'pay')?.value).toBe('1/5 자동 결제 · 약 33만 원');
    expect(chip('hida-5', 'pay')?.value).toBe('결제 완료 · ¥9,880');
  });
  it('keeps the chips to what is known: no empty number chip', () => {
    expect(chip('apa', 'number')).toBeUndefined();
  });
});
