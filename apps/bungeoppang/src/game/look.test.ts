import { describe, expect, it } from 'vitest';
import { shopLook, SIGN_COLORS } from './look.ts';
import { contrastRatio } from '@mingdom/utils';

describe('shopLook', () => {
  it('starts bare and gets something new at nearly every sign level', () => {
    expect(shopLook(0)).toEqual({ lights: false, sign: null, awning: false, glow: 0.55 });
    const seen = new Set<string>();
    for (let l = 0; l <= 6; l++) seen.add(JSON.stringify(shopLook(l)));
    expect(seen.size).toBe(7);
  });

  it('adds lights, then a wooden sign, then an awning, then a neon sign', () => {
    expect(shopLook(1).lights).toBe(true);
    expect(shopLook(3).sign?.kind).toBe('wood');
    expect(shopLook(4).awning).toBe(true);
    expect(shopLook(5).sign?.kind).toBe('neon');
    expect(shopLook(6).sign?.kind).toBe('neon');
  });

  it('only ever gets brighter', () => {
    for (let l = 1; l <= 6; l++) expect(shopLook(l).glow).toBeGreaterThan(shopLook(l - 1).glow);
  });

  it('copes with a level it does not know', () => {
    expect(shopLook(-1)).toEqual(shopLook(0));
    expect(shopLook(99)).toEqual(shopLook(6));
  });

  it('sign letters are readable on their boards (WCAG AA 4.5:1)', () => {
    for (const [k, c] of Object.entries(SIGN_COLORS))
      expect(contrastRatio(c.ink, c.fill), k).toBeGreaterThanOrEqual(4.5);
  });
});
