/**
 * Keeps the screen audit honest about themes (#690). The audit emulates `prefers-color-scheme`,
 * but apps let the user pick a theme and save it (hq: `localStorage['hq-theme']`), and a saved
 * pick wins over the emulated one — so a "dark" audit could quietly shoot the light screen.
 */
export type Scheme = 'light' | 'dark';

/** Storage keys (about the theme) whose saved light/dark choice differs from `scheme`. */
export function savedThemeOverrides(entries: [string, string][], scheme: Scheme): string[] {
  return entries
    .filter(([key, value]) => {
      const v = value.trim().toLowerCase();
      return /theme/i.test(key) && (v === 'light' || v === 'dark') && v !== scheme;
    })
    .map(([key]) => key);
}

/** True when the page's `data-theme` says it is showing the other theme. */
export function themeMismatch(attr: string | null | undefined, scheme: Scheme): boolean {
  return (attr === 'light' || attr === 'dark') && attr !== scheme;
}
