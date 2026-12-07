import {
  AnimatePresence,
  animate,
  m,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { useTheme, type ThemeChoice } from './theme.ts';
import { NotifyButton } from './notify.tsx';
import { relativeTimeKo } from '../shared/time.ts';

export const spring = { type: 'spring', stiffness: 420, damping: 34, mass: 0.8 } as const;
export const ease = [0.2, 0.8, 0.2, 1] as const;

/** Staggered entrance for lists of cards. */
export const listVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045 } },
};
export const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.32, ease } },
};

export function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion();
  const count = useMotionValue(reduce ? value : 0);
  const rounded = useTransform(count, (v) => Math.round(v).toLocaleString('ko-KR'));

  useEffect(() => {
    if (reduce) {
      count.set(value);
      return;
    }
    const controls = animate(count, value, { duration: 0.7, ease });
    return () => controls.stop();
  }, [count, value, reduce]);

  return <m.span>{rounded}</m.span>;
}

export function ScreenHeader({
  eyebrow,
  title,
  fetchedAt,
  loading,
  onRefresh,
}: {
  eyebrow?: string;
  title: string;
  fetchedAt?: string | undefined;
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <header className="screen-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
      </div>
      <div className="screen-header__actions">
        <NotifyButton />
        <ThemeButton />
        <m.button
          type="button"
          className="refresh"
          onClick={onRefresh}
          whileTap={{ scale: 0.9 }}
          aria-label="새로고침"
          title={fetchedAt ? `${relativeTimeKo(fetchedAt)} 업데이트` : undefined}
        >
          <m.svg
            viewBox="0 0 24 24"
            width="20"
            height="20"
            animate={{ rotate: loading ? 360 : 0 }}
            transition={
              loading ? { repeat: Infinity, duration: 0.9, ease: 'linear' } : { duration: 0 }
            }
            aria-hidden
          >
            <path
              d="M20 12a8 8 0 1 1-2.34-5.66M20 4v4h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </m.svg>
        </m.button>
      </div>
    </header>
  );
}

const THEME_OPTIONS: { value: ThemeChoice; label: string; hint: string; icon: string }[] = [
  { value: 'system', label: '자동', hint: '폰 설정을 따라가요', icon: '◐' },
  { value: 'light', label: '라이트', hint: '밝은 화면', icon: '☀' },
  { value: 'dark', label: '다크', hint: '어두운 화면', icon: '☾' },
];

/** Header button that opens a small menu: follow the phone, light, or dark. */
export function ThemeButton() {
  const [choice, pick] = useTheme();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      const outside = e.type === 'pointerdown' && !box.current?.contains(e.target as Node);
      if (outside || (e as globalThis.KeyboardEvent).key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const current = THEME_OPTIONS.find((o) => o.value === choice) ?? THEME_OPTIONS[0];
  return (
    <div className="theme" ref={box}>
      <m.button
        type="button"
        className="refresh theme__button"
        aria-label="화면 테마"
        aria-haspopup="true"
        aria-expanded={open}
        whileTap={{ scale: 0.9 }}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden className="theme__icon">
          {current?.icon}
        </span>
      </m.button>
      <AnimatePresence>
        {open && (
          <m.div
            className="theme__menu"
            role="radiogroup"
            aria-label="화면 테마"
            initial={{ opacity: 0, scale: 0.92, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4, transition: { duration: 0.12 } }}
            transition={spring}
          >
            {THEME_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={choice === o.value}
                className={`theme__option ${choice === o.value ? 'is-active' : ''}`}
                onClick={() => {
                  pick(o.value);
                  setOpen(false);
                }}
              >
                <span aria-hidden className="theme__option-icon">
                  {o.icon}
                </span>
                <span className="theme__option-text">
                  <span className="theme__option-label">{o.label}</span>
                  <span className="theme__option-hint">{o.hint}</span>
                </span>
                {choice === o.value && (
                  <span aria-hidden className="theme__check">
                    ✓
                  </span>
                )}
              </button>
            ))}
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Card({
  children,
  className = '',
  onClick,
  label,
}: {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  label?: string;
}) {
  const interactiveProps = onClick
    ? {
        role: 'button',
        tabIndex: 0,
        onClick,
        whileTap: { scale: 0.97 },
        onKeyDown: (e: KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
          }
        },
      }
    : { role: 'group' };
  return (
    <m.div
      variants={itemVariants}
      className={`card ${onClick ? 'card--interactive' : ''} ${className}`}
      transition={spring}
      {...(label ? { 'aria-label': label } : {})}
      {...interactiveProps}
    >
      {children}
    </m.div>
  );
}

export function LinkRow({ href, children }: { href: string; children: ReactNode }) {
  return (
    <m.a
      variants={itemVariants}
      layout
      className="row"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      whileTap={{ scale: 0.98, backgroundColor: 'var(--press)' }}
    >
      {children}
      <svg className="row__chevron" viewBox="0 0 24 24" width="18" height="18" aria-hidden>
        <path
          d="m9 6 6 6-6 6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </m.a>
  );
}

export function Empty({ emoji, title, body }: { emoji: string; title: string; body?: string }) {
  return (
    <m.div
      className="empty"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <div className="empty__emoji" aria-hidden>
        {emoji}
      </div>
      <p className="empty__title">{title}</p>
      {body && <p className="empty__body">{body}</p>}
    </m.div>
  );
}

export function Skeleton() {
  return (
    <div className="skeleton" aria-busy="true" aria-label="불러오는 중">
      <div className="skeleton__line skeleton__line--title" />
      <div className="skeleton__hero" />
      <div className="skeleton__grid">
        <div />
        <div />
        <div />
        <div />
      </div>
    </div>
  );
}

export function ErrorState({ onRetry, reason }: { onRetry: () => void; reason?: string }) {
  return (
    <div className="error-state">
      <div className="empty__emoji" aria-hidden>
        🛰️
      </div>
      <p className="empty__title">데이터를 불러오지 못했어요</p>
      <p className="empty__body">
        인터넷이 연결되면 저절로 다시 불러와요.
        <br />
        계속 안 되면 다시 로그인해 보세요.
      </p>
      {reason && <p className="error-state__reason">{reason}</p>}
      <div className="error-state__actions">
        <m.button type="button" className="button" whileTap={{ scale: 0.96 }} onClick={onRetry}>
          다시 시도
        </m.button>
        <m.a className="button button--quiet" href="/auth/login" whileTap={{ scale: 0.96 }}>
          GitHub로 다시 로그인
        </m.a>
      </div>
    </div>
  );
}

export function LoginState() {
  return (
    <div className="error-state login">
      <div className="login__mark" aria-hidden>
        m
      </div>
      <p className="empty__title">mingdom HQ</p>
      <p className="empty__body">주인 계정으로 로그인하면 진행 상황을 볼 수 있어요.</p>
      <m.a className="button button--github" href="/auth/login" whileTap={{ scale: 0.96 }}>
        GitHub로 로그인
      </m.a>
    </div>
  );
}
