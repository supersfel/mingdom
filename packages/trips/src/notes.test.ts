import { describe, expect, it } from 'vitest';
import { localDate, splitNote } from './notes.ts';

describe('one box for a memo or a link (사용자 2026-12-14)', () => {
  it('pulls the first link out of what I typed', () => {
    expect(splitNote('버스 시간표 https://example.com/bus?a=1 ')).toEqual({
      body: '버스 시간표',
      url: 'https://example.com/bus?a=1',
    });
    expect(splitNote('https://www.agoda.com/x')).toEqual({
      body: '',
      url: 'https://www.agoda.com/x',
    });
    expect(splitNote(' 여권 챙기기 ')).toEqual({ body: '여권 챙기기', url: '' });
  });
});

describe('the day I wrote it', () => {
  it('is the local date, not UTC', () => {
    expect(localDate(new Date(2027, 0, 12, 0, 30))).toBe('2027-01-12');
    expect(localDate(new Date(2026, 11, 3, 23, 59))).toBe('2026-12-03');
  });
});

describe('keeps line breaks', () => {
  it('a memo of several lines stays several lines', () => {
    expect(splitNote('1. 여권\n2. 유심').body).toBe('1. 여권\n2. 유심');
  });
});
