import { packList, packProgress, packedOf, togglePacked, type PackItem } from '@mingdom/trips';
import { useMemo, useState, type FormEvent } from 'react';
import type { TripStore } from './trip-store.ts';
import { useDraft } from './trips-draft.ts';

/**
 * 준비물 (#349): the trip's starter list plus my own items. One tap ticks (saved with the course,
 * so phone and PC agree); my items can be added and removed.
 */
export function PackingList({
  items,
  store,
  folded = false,
}: {
  items: readonly PackItem[];
  store: TripStore;
  /** Starts folded to one line (during the trip, #364). */
  folded?: boolean;
}) {
  const [open, setOpen] = useState(!folded);
  const rows = useMemo(
    () =>
      packList(
        items,
        store.entries.filter((e) => e.kind === 'pack'),
      ),
    [items, store.entries],
  );
  const ticked = new Set(packedOf(store.course));
  const { done, total } = packProgress(rows, store.course);
  const all = total > 0 && done === total;
  const [text, setText, clearText] = useDraft(`${store.id}:pack`, '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const title = text.trim();
    if (!title || busy) return;
    setBusy(true);
    const failed = await store.add({ kind: 'pack', scope: 'trip', title });
    setBusy(false);
    setError(failed);
    if (!failed) clearText();
  };

  const drop = async (entryId: string) => {
    setError(await store.remove(entryId));
  };

  if (!open)
    return (
      <section className="pack" aria-label="준비물">
        <button
          type="button"
          className="pack__fold"
          aria-expanded={false}
          aria-label={`준비물 ${done}/${total} 펼치기`}
          onClick={() => setOpen(true)}
        >
          <span>🧳 준비물</span>
          <span className={`pack__count ${all ? 'is-done' : ''}`}>
            {all ? `다 챙겼어요 ${done}/${total}` : `${done}/${total} 챙김`} ▾
          </span>
        </button>
      </section>
    );

  return (
    <section className="pack" aria-label="준비물">
      <header className="pack__head">
        <h2 className="notes-view__title">🧳 준비물</h2>
        <span className={`pack__count ${all ? 'is-done' : ''}`}>
          {all ? `다 챙겼어요 ${done}/${total}` : `${done}/${total} 챙김`}
        </span>
      </header>
      <div className="pack__bar" aria-hidden>
        <span style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
      </div>
      <ul className="pack__list">
        {rows.map((r) => {
          const on = ticked.has(r.id);
          return (
            <li key={r.id} className={`pack__row ${on ? 'is-done' : ''}`}>
              <label className="pack__item">
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => store.setCourse(togglePacked(store.course, r.id))}
                />
                <span className="pack__text">{r.text}</span>
                {r.why && <span className="pack__why">{r.why}</span>}
              </label>
              {r.entryId && (
                <button
                  type="button"
                  className="pack__del"
                  aria-label={`${r.text} 지우기`}
                  onClick={() => void drop(r.entryId!)}
                >
                  ✕
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <form className="pack__add" onSubmit={(e) => void add(e)}>
        <input
          aria-label="챙길 것 추가"
          placeholder="챙길 것 추가 (예: 우산)"
          value={text}
          maxLength={120}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" disabled={!text.trim() || busy}>
          추가
        </button>
      </form>
      {error && (
        <p className="pack__error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
