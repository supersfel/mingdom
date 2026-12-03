import { contrastRatio } from './contrast';

export type Tokens = Record<string, string>;

function tokensIn(block: string): Tokens {
  const out: Tokens = {};
  for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    if (m[1] && m[2]) out[m[1]] = m[2].trim();
  }
  return out;
}

/**
 * Reads `:root` custom properties, and the dark theme as light + its overrides, written either as
 * `:root[data-theme='dark'] { … }` (a theme the user picks) or `@media (prefers-color-scheme: dark)`.
 */
export function readThemeTokens(css: string): { light: Tokens; dark: Tokens } {
  const picked = /:root\[data-theme=['"]?dark['"]?\]\s*\{([^}]*)\}/.exec(css);
  const darkAt = css.search(/@media\s*\(prefers-color-scheme:\s*dark\)/);
  const lightPart = darkAt === -1 ? css : css.slice(0, darkAt);
  const lightRoot = /:root\s*\{([^}]*)\}/.exec(lightPart)?.[1] ?? '';
  const darkRoot =
    picked?.[1] ??
    (darkAt === -1 ? '' : (/:root\s*\{([^}]*)\}/.exec(css.slice(darkAt))?.[1] ?? ''));
  const light = tokensIn(lightRoot);
  return { light, dark: { ...light, ...tokensIn(darkRoot) } };
}

export interface PairProblem {
  theme: 'light' | 'dark';
  text: string;
  background: string;
  ratio: number;
}

/** Every `text` token must be readable (4.5:1) on every `on` background token, in both themes. */
export function checkThemePairs(
  css: string,
  pairs: { text: string[]; on: string[] },
  min = 4.5,
): PairProblem[] {
  const themes = readThemeTokens(css);
  const problems: PairProblem[] = [];
  for (const theme of ['light', 'dark'] as const) {
    const t = themes[theme];
    for (const text of pairs.text) {
      for (const background of pairs.on) {
        const fg = t[text];
        const bg = t[background];
        if (!fg || !bg) throw new Error(`missing token ${fg ? background : text} (${theme})`);
        const ratio = contrastRatio(fg, bg);
        if (ratio < min) problems.push({ theme, text, background, ratio });
      }
    }
  }
  return problems;
}
