// @vitest-environment node
import { readFileSync } from 'node:fs';
import { checkThemePairs, contrastRatio } from '@mingdom/utils';
import { describe, expect, it } from 'vitest';
import { ICON } from './Screens.tsx';
import { WEATHERS } from './game/weather.ts';

describe('readable colors', () => {
  it('every store icon letter is readable on its own color (WCAG AA 4.5:1)', () => {
    for (const [id, { color, ink }] of Object.entries(ICON)) {
      expect(contrastRatio(ink, color), id).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('weather chips', () => {
  it('every chip is readable on its own color (WCAG AA 4.5:1)', () => {
    for (const w of WEATHERS)
      expect(contrastRatio(w.ink, w.fill), w.id).toBeGreaterThanOrEqual(4.5);
  });
});

describe('theme colors are readable in light and dark (WCAG AA 4.5:1)', () => {
  const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

  it('text colors on every surface', () => {
    expect(
      checkThemePairs(css, {
        text: ['--text', '--sub', '--accent-text'],
        on: ['--bg', '--card', '--line', '--accent-soft'],
      }),
    ).toEqual([]);
  });

  it('text on the accent fill', () => {
    expect(checkThemePairs(css, { text: ['--on-accent'], on: ['--accent'] })).toEqual([]);
  });
});
