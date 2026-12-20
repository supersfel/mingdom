import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

/** Top-level rules (outside @media etc.) whose selector list contains exactly `selector`. */
function topLevelRules(source: string, selector: string): string[] {
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: string[] = [];
  let depth = 0;
  let head = '';
  let body = '';
  for (const ch of clean) {
    if (ch === '{') {
      depth += 1;
      if (depth === 1) body = '';
      else body += ch;
    } else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        if (head.split(',').some((s) => s.trim() === selector)) rules.push(body);
        head = '';
      } else body += ch;
    } else if (depth === 0) head += ch;
    else body += ch;
  }
  return rules;
}

describe('class names are not reused by another screen (#623)', () => {
  it('.ticket is only the task-list row: one line, icon · title · chevron', () => {
    const rules = topLevelRules(css, '.ticket');
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatch(/display:\s*flex/);
  });
});

describe('the build keeps standard properties next to -webkit- ones (#636)', () => {
  // Minify the way `vite build` does (lightningcss, a dependency of vite). A hand-written
  // `-webkit-backdrop-filter` after `backdrop-filter` made it drop the standard one, so Chrome
  // (the Fold) lost the tab bar blur and the page showed through the tab labels.
  it('every -webkit-<prop> in the built CSS has its standard <prop> in the same rule', () => {
    const require = createRequire(createRequire(import.meta.url).resolve('vite'));
    const lightning = require('lightningcss') as {
      transform(o: object): { code: Uint8Array };
      browserslistToTargets(q: string[]): object;
    };
    const built = new TextDecoder().decode(
      lightning.transform({
        filename: 'styles.css',
        code: Buffer.from(css),
        minify: true,
        targets: lightning.browserslistToTargets([
          'chrome 111',
          'edge 111',
          'firefox 114',
          'safari 16.4',
        ]),
      }).code,
    );
    const missing: string[] = [];
    for (const [, body] of built.matchAll(/\{([^{}]*)\}/g)) {
      for (const [, prop] of (body ?? '').matchAll(
        /-webkit-(backdrop-filter|mask[a-z-]*|user-select):/g,
      )) {
        if (!new RegExp(`(^|;)${prop}:`).test(body ?? '')) missing.push(`${prop} in {${body}}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe('PR card titles are readable (#676)', () => {
  it('.list--pulls .row__title wraps to two lines instead of cutting at one', () => {
    const rules = topLevelRules(css, '.list--pulls .row__title');
    expect(rules).toHaveLength(1);
    expect(rules[0]).toMatch(/white-space:\s*normal/);
    expect(rules[0]).toMatch(/-webkit-line-clamp:\s*2/);
    // Korean breaks between words, not mid-word ("나 / 눠 알리기" → "나눠 알리기")
    expect(rules[0]).toMatch(/word-break:\s*keep-all/);
  });
});

describe('chips inside a card stand out from the card (#688)', () => {
  it('.spend .trip-chip has its own background, not the card colour', () => {
    const rules = topLevelRules(css, '.spend .trip-chip');
    expect(rules).toHaveLength(1);
    const bg = rules[0]?.match(/background:\s*([^;]+);/)?.[1]?.trim();
    expect(bg).toBeDefined();
    expect(bg).not.toBe('var(--card)');
  });
});
