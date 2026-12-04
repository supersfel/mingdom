export type ShareResult = 'shared' | 'copied' | 'cancelled' | 'failed';

interface Env {
  share?: ((data: { title: string; text: string; url: string }) => Promise<void>) | undefined;
  clipboard?: { writeText: (t: string) => Promise<void> } | undefined;
}

const fromBrowser = (): Env => ({
  share: typeof navigator.share === 'function' ? navigator.share.bind(navigator) : undefined,
  clipboard: navigator.clipboard,
});

/** Opens the phone's share sheet; without one (or if it breaks) copies the link instead. */
export async function shareApp(url: string, env: Env = fromBrowser()): Promise<ShareResult> {
  if (env.share) {
    try {
      await env.share({ title: '붕어빵 가게', text: '폰을 접어서 붕어빵을 구워요', url });
      return 'shared';
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    if (env.clipboard) {
      await env.clipboard.writeText(url);
      return 'copied';
    }
  } catch {
    /* fall through */
  }
  return 'failed';
}

/** How to put the game on the home screen when the browser has no install button for us. */
export function installHelp(userAgent: string = navigator.userAgent): string {
  return /iPhone|iPad|iPod/.test(userAgent)
    ? '아래 공유 버튼 → "홈 화면에 추가"를 누르면 앱처럼 쓸 수 있어요'
    : '브라우저 메뉴(⋮) → "앱 설치" 또는 "홈 화면에 추가"를 누르면 앱처럼 쓸 수 있어요';
}

/** Already opened from the home screen. */
export const isInstalled = () =>
  typeof window.matchMedia === 'function' &&
  (window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches);
