import { describe, expect, it } from 'vitest';
import { checkThemePairs, readThemeTokens } from './theme';

const css = `
:root {
  --bg: #ffffff;
  --text: #111111;
  --sub: #999999;
  color-scheme: light dark;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #101010;
    --text: #f0f0f0;
  }
}`;

describe('readThemeTokens', () => {
  it('reads light tokens and dark overrides on top of them', () => {
    const { light, dark } = readThemeTokens(css);
    expect(light).toMatchObject({ '--bg': '#ffffff', '--sub': '#999999' });
    expect(dark).toMatchObject({ '--bg': '#101010', '--text': '#f0f0f0', '--sub': '#999999' });
  });
});

describe('checkThemePairs', () => {
  it('lists every text/background pair below 4.5:1 (grey #999 fails on white only)', () => {
    const problems = checkThemePairs(css, { text: ['--text', '--sub'], on: ['--bg'] });
    expect(problems).toEqual([
      expect.objectContaining({ theme: 'light', text: '--sub', background: '--bg' }),
    ]);
  });
});
