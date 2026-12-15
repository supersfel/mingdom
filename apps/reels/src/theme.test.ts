import { describe, expect, it } from 'vitest';
import {
  beatLook,
  contrast,
  ON_ACCENT,
  openingPop,
  PACE,
  photoFade,
  pickTheme,
  punch,
  rateFor,
} from './theme.ts';

const titles = Array.from({ length: 200 }, (_, i) => `오늘의 논쟁 ${i} 회사 점심 더치페이`);

describe('pickTheme (#300: no presets, always a little different)', () => {
  it('is the same for the same reel, so a re-render matches', () => {
    expect(pickTheme('축의금 5만원 vs 10만원')).toEqual(pickTheme('축의금 5만원 vs 10만원'));
  });

  it('never repeats a look across many reels (continuous values, not a list)', () => {
    const looks = titles.map(pickTheme);
    const keys = new Set(
      looks.map((t) => `${t.accent}|${t.background}|${t.photoTop}|${t.titleSize}`),
    );
    expect(keys.size).toBe(titles.length);
    expect(new Set(looks.map((t) => t.accent)).size).toBeGreaterThan(100);
  });

  it('keeps the same feel: dark background, readable bright accent, sizes in range', () => {
    for (const t of titles.map(pickTheme)) {
      expect(contrast(t.accent, ON_ACCENT), t.accent).toBeGreaterThanOrEqual(7);
      expect(
        contrast(t.accent, t.background),
        `${t.accent} on ${t.background}`,
      ).toBeGreaterThanOrEqual(7);
      expect(contrast('#ffffff', t.background)).toBeGreaterThanOrEqual(15);
      expect(t.titleSize).toBeGreaterThanOrEqual(80);
      expect(t.titleSize).toBeLessThanOrEqual(104);
      expect(Math.abs(t.titleTilt)).toBeLessThanOrEqual(2);
      // Captions stay out of the bottom safe area (420 px).
      expect(t.captionTop).toBeLessThanOrEqual(1920 - 420 - 60);
      expect(t.storyCaptionTop).toBeLessThanOrEqual(1920 - 420 - 60);
    }
  });

  it('fills the screen with the photo in some reels, not all', () => {
    const full = titles.map(pickTheme).filter((t) => t.full).length;
    expect(full).toBeGreaterThan(30);
    expect(full).toBeLessThan(110);
  });
});

describe('beatLook (#300: beats inside one reel differ too)', () => {
  it('changes entry and lean from beat to beat, the same on every render', () => {
    const t = pickTheme('지하철 백팩');
    const looks = ['hook', 'line0', 'line1', 'line2', 'line3', 'vote', 'outro'].map((k) =>
      beatLook(t, k),
    );
    expect(new Set(looks.map((l) => l.entry)).size).toBeGreaterThanOrEqual(3);
    expect(new Set(looks.map((l) => l.tilt)).size).toBeGreaterThanOrEqual(5);
    expect(beatLook(t, 'line1')).toEqual(beatLook(t, 'line1'));
  });
  it('keeps the reel leaning to one caption style', () => {
    const t = pickTheme('시댁 김장');
    const keys = Array.from({ length: 40 }, (_, i) => `line${i}`);
    const same = keys.filter((k) => beatLook(t, k).caption === t.caption).length;
    expect(same).toBeGreaterThan(24);
  });
});

describe('PACE (#296, #300, #315: faster reels)', () => {
  it('talks fast and leaves no gap between beats', () => {
    expect(parseInt(PACE.rate, 10)).toBeGreaterThanOrEqual(60); // #504 한 단계 더
    expect(parseInt(PACE.commentRate, 10)).toBeGreaterThanOrEqual(72);
    expect(PACE.gap).toBeLessThanOrEqual(0.01);
    expect(PACE.tail).toBeLessThanOrEqual(0.03);
    expect(PACE.end).toBeLessThanOrEqual(0.3);
  });
  it('reads comments faster still, like scrolling through them (#315)', () => {
    expect(parseInt(rateFor('reaction0'), 10)).toBeGreaterThan(parseInt(rateFor('line0'), 10));
    expect(rateFor('line3')).toBe(PACE.rate);
    expect(rateFor('hook')).toBe(PACE.rate);
  });
  it('changes the picture at least every 1.5 seconds', () => {
    expect(PACE.maxStill).toBeLessThanOrEqual(1.2);
  });
});

describe('punch', () => {
  it('bumps in at each beat, settles in 0.3 s, and bumps again every PACE.maxStill seconds', () => {
    const beats = [0, 5];
    expect(punch(0, beats).bump).toBeCloseTo(0.07);
    expect(punch(0.35, beats).bump).toBe(0);
    expect(punch(PACE.maxStill, beats).bump).toBeCloseTo(0.07);
    expect(punch(5, beats, 0.1).bump).toBeCloseTo(0.1);
    expect(punch(PACE.maxStill, beats).side).not.toBe(punch(0, beats).side);
  });
  it('stays still before the first beat', () => {
    expect(punch(1, [2]).bump).toBe(0);
  });
});

describe('the first frame is never blank (#492)', () => {
  it('shows the opening photo at full strength from frame 0', () => {
    expect(photoFade(0, 0)).toBe(1);
  });
  it('still fades in a photo that changes later in the reel', () => {
    expect(photoFade(5, 5)).toBe(0);
    expect(photoFade(5.3, 5)).toBe(1);
  });
  it('starts the hook already mostly in, then settles with a little motion', () => {
    expect(openingPop(0)).toBeGreaterThanOrEqual(0.6);
    expect(openingPop(0)).toBeLessThan(1);
    expect(openingPop(1)).toBe(1);
  });
});
