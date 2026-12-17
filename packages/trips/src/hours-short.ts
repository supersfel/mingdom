import { rangesOn } from './timeline.ts';

const fmt = (m: number) =>
  `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/**
 * The hours of one day, short, for a schedule row ("이날 10:00–21:00"): the whole week's text stays
 * on the place card (#589, 사용자 2026-12-17 "글은 많으면 안 돼"). Text it cannot read is kept.
 */
export function shortHours(text: string | undefined, date: string): string {
  if (!text) return '영업시간 확인 전';
  const ranges = rangesOn(text, date);
  if (!ranges.length) return text;
  return `이날 ${ranges.map((r) => `${fmt(r.open)}–${fmt(r.close)}`).join(' · ')}`;
}
