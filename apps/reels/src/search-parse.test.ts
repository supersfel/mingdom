import { describe, expect, it } from 'vitest';
import { searchUrl, summary, viewCount } from '../scripts/bench/search-parse.mjs';

describe('viewCount', () => {
  it('reads the Korean short forms', () => {
    expect(viewCount('조회수 128회')).toBe(128);
    expect(viewCount('1,204')).toBe(1204);
    expect(viewCount('4.3천')).toBe(4300);
    expect(viewCount('1만')).toBe(10_000);
    expect(viewCount('5.6만')).toBe(56_000);
    expect(viewCount('조회수 1.2억회')).toBe(120_000_000);
  });
  it('gives nothing when there is no number, so it is not counted as 0', () => {
    expect(viewCount('조회수 없음')).toBeUndefined();
    expect(viewCount('')).toBeUndefined();
  });
});

describe('searchUrl', () => {
  it('asks for videos of 4 to 20 minutes from this month', () => {
    const u = new URL(searchUrl('온돌 왜'));
    expect(u.searchParams.get('search_query')).toBe('온돌 왜');
    expect([...Buffer.from(u.searchParams.get('sp') ?? '', 'base64')]).toEqual([
      0x12, 6, 8, 4, 16, 1, 24, 3,
    ]);
  });
});

describe('summary', () => {
  it('says how the usual one did, not only the winners', () => {
    expect(summary(['62만', '204', '12', '37', '1.2만'])).toBe(
      '5편 · 중앙값 204회 · 1만 회 넘음 40%',
    );
  });
  it('is honest about an empty page', () => {
    expect(summary([])).toBe('0편');
  });
});
