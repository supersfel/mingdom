import { readFileSync } from 'node:fs';
import { checkThemePairs } from '@mingdom/utils';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

describe('theme colors are readable in light and dark (WCAG AA 4.5:1)', () => {
  it('text colors on every surface', () => {
    expect(
      checkThemePairs(css, {
        text: [
          '--text',
          '--sub',
          '--primary-text',
          '--green-text',
          '--red-text',
          '--purple-text',
          '--amber-text',
        ],
        on: [
          '--bg',
          '--card',
          '--press',
          '--primary-soft',
          '--green-soft',
          '--purple-soft',
          '--red-soft',
          '--amber-soft',
          '--seg-track',
          '--seg-pill',
        ],
      }),
    ).toEqual([]);
  });

  it('text on strong fills', () => {
    expect(checkThemePairs(css, { text: ['--on-text'], on: ['--text'] })).toEqual([]);
    expect(checkThemePairs(css, { text: ['--on-accent'], on: ['--accent-strong'] })).toEqual([]);
  });
});
