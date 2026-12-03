import { useCallback, useEffect, useState } from 'react';

/** "system" follows the phone's dark mode setting. public/theme-boot.js mirrors this before paint. */
export type ThemeChoice = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

export const THEME_KEY = 'trip-theme';
const CHOICES: readonly ThemeChoice[] = ['system', 'light', 'dark'];
/** Phone status bar color: the page background (--bg) of each theme. */
const BAR: Record<Theme, string> = { light: '#f3f5f8', dark: '#101217' };
const DARK_QUERY = '(prefers-color-scheme: dark)';

export function readChoice(storage: Pick<Storage, 'getItem'>): ThemeChoice {
  try {
    const saved = storage.getItem(THEME_KEY);
    return CHOICES.find((c) => c === saved) ?? 'system';
  } catch {
    return 'system'; // storage blocked (private mode)
  }
}

export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): Theme {
  if (choice === 'system') return prefersDark ? 'dark' : 'light';
  return choice;
}

export function applyTheme(doc: Document, theme: Theme): void {
  const root = doc.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  for (const meta of doc.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    meta.content = BAR[theme];
    meta.removeAttribute('media');
  }
}

const prefersDark = () => window.matchMedia?.(DARK_QUERY).matches ?? false;

/** The picked theme, applied to the page; "system" keeps following the phone while open. */
export function useTheme(): [ThemeChoice, (next: ThemeChoice) => void] {
  const [choice, setChoice] = useState<ThemeChoice>(() => readChoice(localStorage));

  useEffect(() => {
    applyTheme(document, resolveTheme(choice, prefersDark()));
    if (choice !== 'system') return;
    const query = window.matchMedia?.(DARK_QUERY);
    const follow = () => applyTheme(document, resolveTheme('system', prefersDark()));
    query?.addEventListener('change', follow);
    return () => query?.removeEventListener('change', follow);
  }, [choice]);

  const pick = useCallback((next: ThemeChoice) => {
    try {
      if (next === 'system') localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, next);
    } catch {
      // Not saved, but still applied for this visit.
    }
    setChoice(next);
  }, []);

  return [choice, pick];
}
