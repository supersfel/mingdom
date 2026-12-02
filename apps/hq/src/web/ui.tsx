import { animate, m, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useEffect, type KeyboardEvent, type ReactNode } from 'react';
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
    </header>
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

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="error-state">
      <div className="empty__emoji" aria-hidden>
        🛰️
      </div>
      <p className="empty__title">데이터를 불러오지 못했어요</p>
      <p className="empty__body">GitHub 연결을 확인하고 다시 시도해 주세요.</p>
      <m.button type="button" className="button" whileTap={{ scale: 0.96 }} onClick={onRetry}>
        다시 시도
      </m.button>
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
