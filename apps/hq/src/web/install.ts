import { useSyncExternalStore } from 'react';

/** Chrome's install prompt event (not in the DOM typings yet). */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let pending: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

// Listen from the moment the app loads: the browser may offer the install before the home tab shows.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // keep Chrome's mini bar away; we show our own button instead
    pending = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    pending = null;
    notify();
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Install the dashboard to the home screen. The prompt can only be used once. */
async function install() {
  const event = pending;
  if (!event) return;
  pending = null;
  notify();
  // The browser may refuse (e.g. already installed); the button simply goes away.
  await event.prompt().catch(() => undefined);
  await event.userChoice.catch(() => undefined);
}

/** `install` when the browser lets us install the app right now, otherwise null. */
export function useInstall(): (() => Promise<void>) | null {
  const available = useSyncExternalStore(
    subscribe,
    () => pending !== null,
    () => false,
  );
  return available ? install : null;
}
