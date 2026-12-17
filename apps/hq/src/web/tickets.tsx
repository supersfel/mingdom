import { AnimatePresence, m, useDragControls, type PanInfo } from 'motion/react';
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { relativeTimeKo } from '../shared/time.ts';
import type { Issue, IssueStatus } from '../shared/types.ts';
import { CLAUDE_HOME, claudeSessionUrl, readClaudeLink, saveClaudeLink } from './claude-link.ts';
import { askText, ticketIcon, ticketTitle, ticketTone, type TicketTone } from '../shared/ticket.ts';
import { itemVariants, spring } from './ui.tsx';
import { StatusControl } from './task-edit.tsx';

export const STATUS_LABEL: Record<IssueStatus, string> = {
  in_progress: '진행 중',
  todo: '할 일',
  done: '완료',
};

/* ───────────── Wide screen (unfolded) ───────────── */

const WIDE = '(min-width: 600px)';
const subscribeWide = (onChange: () => void) => {
  const query = window.matchMedia?.(WIDE);
  query?.addEventListener?.('change', onChange);
  return () => query?.removeEventListener?.('change', onChange);
};
const isWide = () => window.matchMedia?.(WIDE).matches ?? false;

/** True on the unfolded screen (two panes), false on the folded cover screen. */
export function useWide(): boolean {
  return useSyncExternalStore(subscribeWide, isWide, () => false);
}

/* ───────────── Row ───────────── */

export interface TicketView {
  issue: Issue;
  icon: string;
  tone: TicketTone;
  categoryName: string;
}

export function toTicketView(
  issue: Issue,
  projects: readonly { slug: string; icon: string }[],
  categoryName: string,
): TicketView {
  return {
    issue,
    icon: ticketIcon(issue.category, projects),
    tone: ticketTone(issue.category),
    categoryName,
  };
}

export function TicketIcon({
  icon,
  tone,
  size = 'md',
}: {
  icon: string;
  tone: TicketTone;
  size?: 'md' | 'lg';
}) {
  return (
    <span className={`ticket-icon ticket-icon--${tone} ticket-icon--${size}`} aria-hidden>
      {icon}
    </span>
  );
}

export function TicketRow({
  ticket,
  selected,
  onOpen,
}: {
  ticket: TicketView;
  selected: boolean;
  onOpen: () => void;
}) {
  const { issue } = ticket;
  const blocked = issue.blocked && issue.status !== 'done';
  return (
    <m.li variants={itemVariants} layout="position" className="ticket-list__item">
      <m.button
        type="button"
        className={`ticket ${selected ? 'is-selected' : ''}`}
        aria-current={selected || undefined}
        onClick={onOpen}
        whileTap={{ scale: 0.98 }}
        transition={spring}
      >
        <TicketIcon icon={ticket.icon} tone={ticket.tone} />
        <span className="ticket__body">
          <span className="ticket__title">{ticketTitle(issue.title)}</span>
          <span className="ticket__meta">
            {ticket.categoryName} · {relativeTimeKo(issue.closedAt ?? issue.updatedAt)}
          </span>
        </span>
        {blocked && <span className="badge badge--blocked">막힘</span>}
        <svg className="ticket__chevron" viewBox="0 0 24 24" width="18" height="18" aria-hidden>
          <path
            d="M9 6l6 6-6 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </m.button>
    </m.li>
  );
}

/** Home: the work in progress, a little bigger, with its one-line goal. */
export function NowCard({ ticket, onOpen }: { ticket: TicketView; onOpen: () => void }) {
  const { issue } = ticket;
  return (
    <m.button
      type="button"
      variants={itemVariants}
      className="now"
      onClick={onOpen}
      whileTap={{ scale: 0.98 }}
      transition={spring}
    >
      <span className="now__head">
        <TicketIcon icon={ticket.icon} tone={ticket.tone} />
        <span className="ticket__body">
          <span className="ticket__title">{ticketTitle(issue.title)}</span>
          <span className="ticket__meta">
            <span className="now__live" aria-hidden />
            {ticket.categoryName} · {relativeTimeKo(issue.updatedAt)}
          </span>
        </span>
        <svg className="ticket__chevron" viewBox="0 0 24 24" width="18" height="18" aria-hidden>
          <path
            d="M9 6l6 6-6 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {issue.summary && <span className="now__summary">{issue.summary}</span>}
    </m.button>
  );
}

/* ───────────── Detail ───────────── */

const dateKo = (iso: string) =>
  new Date(iso).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric' });

export function TicketDetail({
  ticket,
  titleId,
  onMove,
}: {
  ticket: TicketView;
  titleId?: string;
  /** Given on the 할 일 screen: the detail can move the to-do between columns (#11). */
  onMove?: (number: number, status: IssueStatus) => Promise<void>;
}) {
  const { issue } = ticket;
  const [copied, setCopied] = useState(false);
  const [link, setLink] = useState(() => readClaudeLink(localStorage));
  const blocked = issue.blocked && issue.status !== 'done';
  return (
    <div className="detail">
      <TicketIcon icon={ticket.icon} tone={ticket.tone} size="lg" />
      <h2 className="detail__title" id={titleId}>
        {ticketTitle(issue.title)}
      </h2>
      <p className="detail__tags">
        <span className={`tag tag--${issue.status}`}>{STATUS_LABEL[issue.status]}</span>
        {blocked && <span className="tag tag--blocked">막힘</span>}
        <span className="tag">{ticket.categoryName}</span>
      </p>
      {onMove && (
        <StatusControl
          key={`${issue.number}-${issue.status}`}
          status={issue.status}
          onMove={(status) => onMove(issue.number, status)}
        />
      )}
      {issue.summary ? (
        <p className="detail__summary">{issue.summary}</p>
      ) : (
        <p className="detail__summary detail__summary--empty">아직 설명이 없어요</p>
      )}
      <dl className="detail__facts">
        <div>
          <dt>번호</dt>
          <dd>#{issue.number}</dd>
        </div>
        <div>
          <dt>{issue.closedAt ? '끝낸 때' : '마지막 변경'}</dt>
          <dd>{relativeTimeKo(issue.closedAt ?? issue.updatedAt)}</dd>
        </div>
        <div>
          <dt>만든 날</dt>
          <dd>{dateKo(issue.createdAt)}</dd>
        </div>
      </dl>
      <div className="detail__actions">
        <m.a
          className="detail__cta"
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => {
            // Started inside the tap, so the browser allows it; the link opens Claude meanwhile.
            void navigator.clipboard
              ?.writeText(askText(issue))
              .then(() => setCopied(true))
              .catch(() => {});
          }}
          whileTap={{ scale: 0.97 }}
          transition={spring}
        >
          Claude에게 물어보기
        </m.a>
        <m.a
          className="detail__cta detail__cta--quiet"
          href={issue.url}
          target="_blank"
          rel="noopener noreferrer"
          whileTap={{ scale: 0.97 }}
          transition={spring}
        >
          GitHub에서 자세히 보기
        </m.a>
      </div>
      {copied && (
        <p className="detail__copied" role="status">
          "{askText(issue).trim()}" 복사했어요. Claude에 붙여넣고 물어보세요
        </p>
      )}
      <SessionLinkForm
        saved={link === CLAUDE_HOME ? null : link}
        onSave={(next) => {
          saveClaudeLink(localStorage, next);
          setLink(next ?? CLAUDE_HOME);
        }}
      />
    </div>
  );
}

/** Saves the link of the Claude session on the PC, so questions go there instead of a new chat. */
function SessionLinkForm({
  saved,
  onSave,
}: {
  saved: string | null;
  onSave: (url: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(saved ?? '');
  const [error, setError] = useState(false);
  if (!open) {
    return (
      <button type="button" className="session-link__toggle" onClick={() => setOpen(true)}>
        {saved
          ? 'PC 세션 주소 바꾸기 · 지금은 내 PC 세션으로 열려요'
          : 'PC 세션 주소 넣기 · 지금은 새 채팅으로 열려요'}
      </button>
    );
  }
  return (
    <form
      className="session-link"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const url = claudeSessionUrl(text);
        if (!url) {
          setError(true);
          return;
        }
        onSave(url);
        setError(false);
        setOpen(false);
      }}
    >
      <label className="session-link__label" htmlFor="session-link">
        Claude 앱에서 PC 세션을 열고 링크를 복사해 붙여넣어요
      </label>
      <input
        id="session-link"
        type="url"
        inputMode="url"
        aria-label="Claude 세션 주소"
        placeholder="https://claude.ai/code/…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {error && (
        <p className="session-link__error" role="alert">
          claude.ai 주소만 넣을 수 있어요
        </p>
      )}
      <div className="session-link__buttons">
        <button type="submit" className="button">
          저장
        </button>
        {saved && (
          <button
            type="button"
            className="button button--quiet"
            onClick={() => {
              onSave(null);
              setText('');
              setOpen(false);
            }}
          >
            지우기
          </button>
        )}
      </div>
    </form>
  );
}

/* ───────────── Bottom sheet (folded screen) ───────────── */

const sheetSpring = { type: 'spring', stiffness: 380, damping: 36, mass: 0.9 } as const;

/** Slides up from the bottom. Closes on the backdrop, Esc, or a swipe down. */
export function BottomSheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: (titleId: string) => ReactNode;
}) {
  const titleId = useId();
  const sheet = useRef<HTMLDivElement>(null);
  const dragControls = useDragControls();

  // Latest onClose without re-running the open/close effect (which owns a history entry).
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    const back = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current();
    document.addEventListener('keydown', onKey);
    // The phone's back button closes the sheet instead of leaving the app: the sheet gets its own
    // history entry, and going back from it (popstate) closes it.
    window.history.pushState({ sheet: true }, '');
    const onBack = () => close.current();
    window.addEventListener('popstate', onBack);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sheet.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', onBack);
      // Closed some other way (Esc, backdrop, swipe): drop the sheet's history entry too.
      if ((window.history.state as { sheet?: boolean } | null)?.sheet) window.history.back();
      document.body.style.overflow = overflow;
      back?.focus?.();
    };
  }, [open]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) onClose();
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <>
          <m.div
            key="backdrop"
            className="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <m.div
            key="sheet"
            ref={sheet}
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={sheetSpring}
            drag="y"
            // Only the handle starts a drag (#583): the card itself scrolls under a finger.
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.7 }}
            onDragEnd={onDragEnd}
          >
            <div
              className="sheet__handle"
              aria-hidden
              onPointerDown={(e) => dragControls.start(e)}
            />
            {children(titleId)}
          </m.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
}
