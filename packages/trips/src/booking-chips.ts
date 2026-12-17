import { paidMoney, type BookingView } from './bookings.ts';

/** One key fact of a booking, as a chip on its card (#576): short, one glance. */
export interface BookingChip {
  kind: 'site' | 'number' | 'pay' | 'cancel';
  label: string;
  value: string;
  tone: 'plain' | 'info' | 'warn';
  /** Tapping copies the value (the booking number). */
  copy?: boolean;
}

const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
const days = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
const krw = (n: number) =>
  n >= 10000
    ? `약 ${Math.round(n / 10000).toLocaleString('ko-KR')}만 원`
    : `${n.toLocaleString('ko-KR')}원`;

/**
 * The few facts to find at a glance (사용자 2026-12-17 "주저리주저리 글은 많으면 안 되지만 핵심
 * 정보들은 내가 찾기 쉬워야"): where and on which account it was booked, the number, how and when
 * the money goes, and until when it can be cancelled. Only what is known.
 */
export function bookingChips(b: BookingView, today: string): BookingChip[] {
  const out: BookingChip[] = [];
  if (b.site)
    out.push({
      kind: 'site',
      label: '예약한 곳',
      value: b.account?.other ? `${b.site} · 다른 계정` : b.site,
      tone: b.account?.other ? 'warn' : 'plain',
    });
  if (b.number)
    out.push({ kind: 'number', label: '예약번호', value: b.number, tone: 'plain', copy: true });
  if (b.paid) {
    const m = paidMoney(b.paid);
    const amount =
      m.cur === 'KRW' ? `${m.n.toLocaleString('ko-KR')}원` : `¥${m.n.toLocaleString('ko-KR')}`;
    const later = b.paid.on && b.paid.on > today;
    out.push({
      kind: 'pay',
      label: '결제',
      value: later ? `${md(b.paid.on!)} 현장 결제 · ${amount}` : `결제 완료 · ${amount}`,
      tone: 'plain',
    });
  } else if (b.estimate) {
    out.push({
      kind: 'pay',
      label: '결제',
      value: b.estimate.on
        ? `${md(b.estimate.on)} 자동 결제 · ${krw(b.estimate.krw)}`
        : `예상 ${krw(b.estimate.krw)}`,
      tone: 'plain',
    });
  }
  if (b.cancel) {
    if ('none' in b.cancel)
      out.push({ kind: 'cancel', label: '취소', value: '환불 불가', tone: 'plain' });
    else {
      const left = days(today, b.cancel.freeUntil);
      out.push(
        left < 0
          ? { kind: 'cancel', label: '취소', value: '무료 취소 끝', tone: 'plain' }
          : {
              kind: 'cancel',
              label: '무료 취소',
              value: `${md(b.cancel.freeUntil)}까지 무료 · ${left === 0 ? '오늘까지' : `D-${left}`}`,
              tone: left <= 3 ? 'warn' : 'info',
            },
      );
    }
  }
  return out;
}
