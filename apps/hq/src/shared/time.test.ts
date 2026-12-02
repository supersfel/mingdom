import { describe, expect, it } from 'vitest';
import { relativeTimeKo } from './time.ts';

const now = new Date('2026-12-08T12:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('relativeTimeKo', () => {
  it.each([
    [ago(10_000), '방금 전'],
    [ago(5 * MIN), '5분 전'],
    [ago(3 * HOUR), '3시간 전'],
    [ago(2 * DAY), '2일 전'],
  ])('%s → %s', (iso, expected) => {
    expect(relativeTimeKo(iso, now)).toBe(expected);
  });

  it('shows a calendar date for anything a week or older', () => {
    expect(relativeTimeKo('2026-11-20T03:00:00Z', now)).toBe('11월 20일');
  });

  it('treats future timestamps (clock skew) as just now', () => {
    expect(relativeTimeKo(ago(-5 * MIN), now)).toBe('방금 전');
  });
});
