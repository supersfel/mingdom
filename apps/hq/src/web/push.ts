/**
 * Turning phone notifications on and off (#262 new reels, #12 finished work). Browser APIs come in
 * through `PushEnv` so the flow is tested without a browser.
 */
export type PushState = 'unsupported' | 'denied' | 'off' | 'on';

interface SubLike {
  endpoint: string;
  toJSON(): unknown;
  unsubscribe(): Promise<boolean>;
}
interface ManagerLike {
  getSubscription(): Promise<SubLike | null>;
  subscribe(o: { userVisibleOnly: boolean; applicationServerKey: Uint8Array }): Promise<SubLike>;
}
export interface PushEnv {
  permission: () => NotificationPermission;
  requestPermission: () => Promise<NotificationPermission>;
  /** null = this browser has no Web Push. */
  pushManager: () => Promise<ManagerLike | null>;
  fetchImpl: typeof fetch;
}

export function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export function browserPushEnv(): PushEnv {
  const has =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;
  return {
    permission: () => (has ? Notification.permission : 'denied'),
    requestPermission: () => Notification.requestPermission(),
    pushManager: async () =>
      has ? ((await navigator.serviceWorker.ready).pushManager as unknown as ManagerLike) : null,
    fetchImpl: (...a) => fetch(...a),
  };
}

export function pushControl(env: PushEnv) {
  const tell = (method: 'POST' | 'DELETE', body: unknown) =>
    env.fetchImpl('/api/push/subscription', {
      method,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });

  const state = async (): Promise<PushState> => {
    const pm = await env.pushManager();
    if (!pm) return 'unsupported';
    if (env.permission() === 'denied') return 'denied';
    return (await pm.getSubscription()) ? 'on' : 'off';
  };

  return {
    state,
    async on(): Promise<PushState> {
      const pm = await env.pushManager();
      if (!pm) return 'unsupported';
      if ((await env.requestPermission()) !== 'granted') return 'denied';
      const res = await env.fetchImpl('/api/push/key');
      if (!res.ok) throw new Error(String(res.status));
      const { publicKey } = (await res.json()) as { publicKey: string };
      const sub =
        (await pm.getSubscription()) ??
        (await pm.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) }));
      const saved = await tell('POST', sub.toJSON());
      if (!saved.ok) throw new Error(String(saved.status));
      return 'on';
    },
    async off(): Promise<PushState> {
      const pm = await env.pushManager();
      const sub = await pm?.getSubscription();
      if (sub) {
        await tell('DELETE', { endpoint: sub.endpoint }).catch(() => undefined);
        await sub.unsubscribe();
      }
      return 'off';
    },
    /** On app open: re-send an existing subscription so the server's saved sign-in stays fresh. */
    async renew(): Promise<void> {
      const pm = await env.pushManager();
      const sub = await pm?.getSubscription();
      if (sub && env.permission() === 'granted')
        await tell('POST', sub.toJSON()).catch(() => undefined);
    },
  };
}
