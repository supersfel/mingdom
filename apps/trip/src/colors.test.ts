// @vitest-environment node
import { readFileSync } from 'node:fs';
import { checkThemePairs } from '@mingdom/utils';
import { describe, expect, it } from 'vitest';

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

  it('warm note text on its chip', () => {
    expect(checkThemePairs(css, { text: ['--warm-text'], on: ['--warm-soft'] })).toEqual([]);
  });

  it('fixed chip text on its chip', () => {
    expect(checkThemePairs(css, { text: ['--green-text'], on: ['--green-soft'] })).toEqual([]);
  });

  it('text on the accent fill', () => {
    expect(checkThemePairs(css, { text: ['--on-accent'], on: ['--accent'] })).toEqual([]);
  });
});
