import { describe, expect, it } from 'vitest';
import { PACE, pickTheme, punch, THEMES } from './theme.ts';

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

describe('pickTheme (#296: every reel looks a little different)', () => {
  it('is the same for the same reel, so a re-render matches', () => {
    expect(pickTheme('축의금 5만원 vs 10만원')).toEqual(pickTheme('축의금 5만원 vs 10만원'));
  });

  it('spreads different reels over different looks', () => {
    const titles = Array.from({ length: 12 }, (_, i) => `오늘의 논쟁 ${i}번 회사 점심 더치페이`);
    const looks = titles.map(pickTheme);
    expect(new Set(looks.map((t) => t.layout)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(looks.map((t) => t.accent)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(looks.map((t) => t.caption)).size).toBeGreaterThanOrEqual(2);
  });

  it('keeps every accent readable: dark text on it, and it on the dark background', () => {
    for (const t of THEMES.accents) {
      expect(contrast(t, '#15151a'), t).toBeGreaterThanOrEqual(7);
      for (const bg of THEMES.backgrounds)
        expect(contrast(t, bg), `${t} on ${bg}`).toBeGreaterThanOrEqual(7);
    }
  });
});

describe('PACE (#296: faster reels)', () => {
  it('talks faster and leaves almost no gap between beats', () => {
    expect(parseInt(PACE.rate, 10)).toBeGreaterThanOrEqual(25);
    expect(PACE.gap).toBeLessThanOrEqual(0.06);
    expect(PACE.tail).toBeLessThanOrEqual(0.15);
  });
  it('changes the picture at least every ~2 seconds', () => {
    expect(PACE.maxStill).toBeLessThanOrEqual(2.2);
  });
});

describe('punch (#296: the picture never sits still)', () => {
  it('bumps in at each beat, settles in 0.3 s, and bumps again every PACE.maxStill seconds', () => {
    const beats = [0, 5];
    expect(punch(0, beats).bump).toBeCloseTo(0.07);
    expect(punch(0.35, beats).bump).toBe(0);
    expect(punch(PACE.maxStill, beats).bump).toBeCloseTo(0.07);
    expect(punch(5, beats).bump).toBeCloseTo(0.07);
    expect(punch(PACE.maxStill, beats).side).not.toBe(punch(0, beats).side);
  });
  it('stays still before the first beat', () => {
    expect(punch(1, [2]).bump).toBe(0);
  });
});
