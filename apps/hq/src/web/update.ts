/**
 * Keeps an installed (home-screen) app on the newest version.
 * A phone app can stay open for days; without this it keeps running the code it first loaded,
 * so fixes that are already deployed never show up.
 */

const BUILD = /\/assets\/index-[\w-]+\.js/;

/** The built entry script named in a page, e.g. `/assets/index-Ab12.js` (null in development). */
export function buildIn(html: string): string | null {
  return BUILD.exec(html)?.[0] ?? null;
}

function runningBuild(): string | null {
  for (const script of Array.from(document.querySelectorAll('script[type="module"][src]'))) {
    const found = buildIn(script.getAttribute('src') ?? '');
    if (found) return found;
  }
  return null;
}

/** Reloads the page when the server has a newer build. Returns whether it did. */
export async function checkForUpdate({
  fetchImpl = fetch,
  reload = () => window.location.reload(),
}: { fetchImpl?: typeof fetch; reload?: () => void } = {}): Promise<boolean> {
  const running = runningBuild();
  if (!running) return false;
  try {
    const res = await fetchImpl('/', { cache: 'no-store' });
    if (!res.ok) return false;
    const latest = buildIn(await res.text());
    if (!latest || latest === running) return false;
  } catch {
    return false; // offline: keep the current version
  }
  reload();
  return true;
}

/** Checks for a new version whenever the app comes back on screen. Returns a stop function. */
export function watchForUpdates(check: () => Promise<boolean> = checkForUpdate): () => void {
  const onVisible = () => {
    if (document.visibilityState === 'visible') void check();
  };
  document.addEventListener('visibilitychange', onVisible);
  return () => document.removeEventListener('visibilitychange', onVisible);
}
