import { describe, expect, it } from 'vitest';
import { savedThemeOverrides, themeMismatch } from './theme-pin';

describe('savedThemeOverrides', () => {
  it('finds a saved light choice when auditing dark (#690)', () => {
    expect(savedThemeOverrides([['hq-theme', 'light']], 'dark')).toEqual(['hq-theme']);
  });

  it('leaves a saved choice that already matches', () => {
    expect(savedThemeOverrides([['hq-theme', 'dark']], 'dark')).toEqual([]);
  });

  it('ignores keys that are not about the theme, and values that are not a theme', () => {
    expect(
      savedThemeOverrides(
        [
          ['bp-save', 'light'],
          ['app-theme', 'system'],
          ['Theme', 'LIGHT'],
        ],
        'dark',
      ),
    ).toEqual(['Theme']);
  });
});

describe('themeMismatch', () => {
  it('is true when the page shows the other theme', () => {
    expect(themeMismatch('light', 'dark')).toBe(true);
  });

  it('is false when it matches or the page has no theme attribute', () => {
    expect(themeMismatch('dark', 'dark')).toBe(false);
    expect(themeMismatch(null, 'dark')).toBe(false);
    expect(themeMismatch('', 'light')).toBe(false);
  });
});
