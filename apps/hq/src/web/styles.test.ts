import { readFileSync } from 'node:fs';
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
