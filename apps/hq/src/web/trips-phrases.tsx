import { PHRASES, type Phrase } from '@mingdom/trips';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * 보여주기 (#358): everyday Japanese lines; tap one and it fills the screen in big type so the
 * phone can be turned to staff. Any tap, Back-style Escape, closes it.
 */
export function PhraseCards({ folded = false }: { folded?: boolean }) {
  const [open, setOpen] = useState<Phrase | null>(null);
  // Before the trip they are one line, so the page reads short (#408).
  const [shown, setShown] = useState(!folded);
  const opener = useRef<HTMLButtonElement | null>(null);

  if (!shown)
    return (
      <section className="phrases" aria-label="보여주기">
        <button
          type="button"
          className="fold-row"
          aria-expanded={false}
          onClick={() => setShown(true)}
        >
          <span>
            🗣️ 보여주기 <small>일본어 한마디 {PHRASES.length}개 · 직원에게 크게 보여 줘요</small>
          </span>
          <span aria-hidden>›</span>
        </button>
      </section>
    );
  return (
    <section className="phrases" aria-label="보여주기">
      <h2 className="notes-view__title">🗣️ 보여주기</h2>
      <p className="phrases__hint">누르면 화면 가득 커져요. 직원에게 보여 주세요.</p>
      <div className="phrases__grid">
        {PHRASES.map((p) => (
          <button
            key={p.id}
            type="button"
            className="phrases__card"
            onClick={(e) => {
              opener.current = e.currentTarget;
              setOpen(p);
            }}
          >
            <span aria-hidden>{p.emoji}</span>
            <span className="phrases__ko">{p.ko}</span>
            <span className="phrases__ja" lang="ja">
              {p.ja}
            </span>
          </button>
        ))}
      </div>
      {open && (
        <BigPhrase
          phrase={open}
          onClose={() => {
            setOpen(null);
            opener.current?.focus();
          }}
        />
      )}
    </section>
  );
}

function BigPhrase({ phrase, onClose }: { phrase: Phrase; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div
      ref={box}
      className="phrase-big"
      role="dialog"
      aria-modal="true"
      aria-label={phrase.ko}
      tabIndex={-1}
      onClick={onClose}
    >
      <p className="phrase-big__ja" lang="ja">
        {phrase.ja}
      </p>
      <p className="phrase-big__ko">{phrase.ko}</p>
      <p className="phrase-big__close">아무 데나 누르면 닫혀요</p>
    </div>,
    document.body,
  );
}
