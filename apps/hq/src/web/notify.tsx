import { AnimatePresence, m } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { browserPushEnv, pushControl, type PushEnv, type PushState } from './push.ts';

const NOTE: Record<PushState, string> = {
  on: '알림을 켰어요. 확인할 일·막힌 일은 바로, 새 릴스·끝난 일은 모아서 알려 드려요(밤 11시~아침 8시 것은 아침에).',
  off: '알림을 껐어요.',
  denied: '폰 설정에서 이 앱의 알림을 허용해 주세요.',
  unsupported: '',
};

/** Header bell: one tap turns phone notifications on or off (#262, #12). Hidden where unsupported. */
export function NotifyButton({ env }: { env?: PushEnv }) {
  const push = useMemo(() => pushControl(env ?? browserPushEnv()), [env]);
  const [state, setState] = useState<PushState | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    let live = true;
    void push
      .state()
      .then((s) => {
        if (!live) return;
        setState(s);
        if (s === 'on') void push.renew();
      })
      .catch(() => live && setState('unsupported'));
    return () => {
      live = false;
      clearTimeout(timer.current);
    };
  }, [push]);

  if (state === null || state === 'unsupported') return null;

  const say = (text: string) => {
    setNote(text);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setNote(null), 2600);
  };

  const toggle = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const next = state === 'on' ? await push.off() : await push.on();
      setState(next);
      say(NOTE[next]);
      navigator.vibrate?.(8);
    } catch {
      say('알림 설정을 못 바꿨어요. 잠시 뒤 다시 눌러 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const on = state === 'on';
  return (
    <div className="notify">
      <m.button
        type="button"
        className={`refresh notify__button ${on ? 'is-on' : ''}`}
        aria-label={on ? '알림 끄기' : '알림 켜기'}
        aria-pressed={on}
        whileTap={{ scale: 0.9 }}
        onClick={() => void toggle()}
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          aria-hidden
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          {!on && <path d="M3 3l18 18" />}
        </svg>
      </m.button>
      <AnimatePresence>
        {note && (
          <m.p
            role="status"
            className="notify__note"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {note}
          </m.p>
        )}
      </AnimatePresence>
    </div>
  );
}
