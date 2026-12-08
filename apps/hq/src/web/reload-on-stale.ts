/**
 * Screens like 여행 and 릴스 load their code only when opened. Every deploy renames those files,
 * so a phone that kept hq open since before the deploy asks for a file that is gone and the
 * screen fails. Reloading once picks up the new version; a flag stops a reload loop when the
 * failure is something else (e.g. offline).
 */
const KEY = 'hq.reloaded';

interface Deps {
  store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  reload: () => void;
}

const browser = (): Deps => ({ store: sessionStorage, reload: () => window.location.reload() });

export async function retryAfterDeploy<T>(
  load: () => Promise<T>,
  deps: Deps = browser(),
): Promise<T> {
  try {
    const mod = await load();
    deps.store.removeItem(KEY);
    return mod;
  } catch (error) {
    if (deps.store.getItem(KEY)) throw error;
    deps.store.setItem(KEY, '1');
    deps.reload();
    // Keep the screen in its loading state while the page reloads.
    return new Promise<T>(() => {});
  }
}
