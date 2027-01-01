import { describe, expect, it } from 'vitest';
import { CHART_COLORS, SHADE, shadeOf } from './shade.ts';

const lum = (rgb: number[]) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const hex = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
/** Contrast of a text colour over a pure white photo under the shade: the worst case. */
const worst = (color: string, alpha: number) => {
  const bg = SHADE.map((c) => c * alpha + 255 * (1 - alpha));
  return (lum(hex(color)) + 0.05) / (lum(bg) + 0.05);
};

describe('chart shade', () => {
  it('keeps the photo visible behind a chart', () => {
    for (const kind of ['number', 'bars', 'timeline'] as const)
      expect(shadeOf(kind)).toBeLessThanOrEqual(0.72);
  });

  it('keeps large text readable (3:1) over the brightest photo', () => {
    const { gold, dim, white } = CHART_COLORS;
    for (const c of [gold, white]) expect(worst(c, shadeOf('number'))).toBeGreaterThanOrEqual(3);
    for (const kind of ['bars', 'timeline', 'table', 'ridge'] as const)
      for (const c of [gold, dim, white]) expect(worst(c, shadeOf(kind))).toBeGreaterThanOrEqual(3);
  });
});
