// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { THEME_KEY, applyTheme, readChoice, resolveTheme } from './theme.ts';

afterEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  document.documentElement.style.colorScheme = '';
});

describe('theme choice', () => {
  it('defaults to following the phone, and ignores junk in storage', () => {
    expect(readChoice(localStorage)).toBe('system');
    localStorage.setItem(THEME_KEY, 'neon');
    expect(readChoice(localStorage)).toBe('system');
    localStorage.setItem(THEME_KEY, 'dark');
    expect(readChoice(localStorage)).toBe('dark');
  });

  it('resolves "system" with the phone setting, and keeps a picked theme as is', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('applies a theme to the page (tokens, form controls, and the phone status bar)', () => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.append(meta);
    applyTheme(document, 'dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(meta.content).toBe('#101217');
    applyTheme(document, 'light');
    expect(meta.content).toBe('#f3f5f8');
    meta.remove();
  });
});

describe('boot script (runs before the first paint)', () => {
  const boot = readFileSync(resolve(process.cwd(), 'public/theme-boot.js'), 'utf8');
  const run = () => new Function(boot)();

  it('applies the saved theme', () => {
    localStorage.setItem(THEME_KEY, 'dark');
    run();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('follows the phone when nothing was picked', () => {
    window.matchMedia = ((q: string) => ({ matches: q.includes('dark') })) as typeof matchMedia;
    run();
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
