import { useCallback, useEffect, useState } from 'react';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}

/** The browser's one-tap install (Chrome/Android), kept from the moment it offers it. Undefined if it never does. */
export function useInstall(): (() => void) | undefined {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const onOffer = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const onDone = () => setEvent(null);
    window.addEventListener('beforeinstallprompt', onOffer);
    window.addEventListener('appinstalled', onDone);
    return () => {
      window.removeEventListener('beforeinstallprompt', onOffer);
      window.removeEventListener('appinstalled', onDone);
    };
  }, []);
  const install = useCallback(() => {
    void event?.prompt();
    setEvent(null);
  }, [event]);
  return event ? install : undefined;
}
