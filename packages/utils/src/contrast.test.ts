import { describe, expect, it } from 'vitest';
import { blend, contrastRatio, isReadable, parseColor } from './contrast';

describe('parseColor', () => {
  it('reads the rgb()/rgba() strings browsers return from getComputedStyle', () => {
    expect(parseColor('rgb(255, 255, 255)')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseColor('rgba(0, 0, 0, 0.5)')).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
    expect(parseColor('rgb(10 20 30 / 0.25)')).toEqual({ r: 10, g: 20, b: 30, a: 0.25 });
  });

  it('reads hex and transparent', () => {
    expect(parseColor('#3d7bff')).toEqual({ r: 61, g: 123, b: 255, a: 1 });
    expect(parseColor('transparent')).toEqual({ r: 0, g: 0, b: 0, a: 0 });
  });

  it('reads color(srgb …), what color-mix() computes to (#636)', () => {
    expect(parseColor('color(srgb 1 1 1 / 0.82)')).toEqual({ r: 255, g: 255, b: 255, a: 0.82 });
    expect(parseColor('color(srgb 0.106 0.118 0.145)')).toEqual({ r: 27, g: 30, b: 37, a: 1 });
  });

  it('returns null for things it cannot read', () => {
    expect(parseColor('color(display-p3 1 0 0)')).toBeNull();
    expect(parseColor('')).toBeNull();
  });
});

describe('contrastRatio (WCAG 2)', () => {
  it('is 21 for black on white and 1 for the same color', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
  });

  it('catches white text on a light card (the dark-mode bug)', () => {
    expect(contrastRatio('rgb(241, 243, 246)', '#fff6e9')).toBeLessThan(1.2);
  });
});

describe('blend', () => {
  it('lays a see-through color over what is behind it', () => {
    expect(blend({ r: 0, g: 0, b: 0, a: 0.5 }, { r: 255, g: 255, b: 255, a: 1 })).toEqual({
      r: 128,
      g: 128,
      b: 128,
      a: 1,
    });
  });
});

describe('isReadable', () => {
  it('needs 4.5:1 for body text and 3:1 for large text', () => {
    expect(isReadable(4.5, { fontSizePx: 14, bold: false })).toBe(true);
    expect(isReadable(4.4, { fontSizePx: 14, bold: false })).toBe(false);
    expect(isReadable(3.1, { fontSizePx: 24, bold: false })).toBe(true);
    expect(isReadable(3.1, { fontSizePx: 19, bold: true })).toBe(true);
    expect(isReadable(3.1, { fontSizePx: 19, bold: false })).toBe(false);
  });
});
