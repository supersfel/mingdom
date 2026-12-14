import { useState, type FormEvent, type ReactNode } from 'react';
import type { Entry, TripStore } from './trip-store.ts';

const label = (e: Entry) => e.body || e.title || e.url;

/** Notes and links for one place in the trip: the whole trip, a day, or a candidate. */
export function NotesPanel({
  store,
  scope,
  name,
  heading,
  compact = false,
  extra,
}: {
  store: TripStore;
  scope: string;
  name: string;
  heading?: string;
  /** Show only a "+ 메모" button until it is pressed (keeps long pages short). */
  compact?: boolean;
  /** Shown under the heading, e.g. my rating of the place. */
  extra?: ReactNode;
}) {
  const [writing, setWriting] = useState(!compact);
  const items = store.entries.filter(
    (e) => e.scope === scope && (e.kind === 'note' || e.kind === 'link'),
  );
  return (
    <section className="notes" aria-label={name}>
      {heading && <h2 className="notes__title">{heading}</h2>}
      {extra}
      {items.length > 0 && (
        <ul className="notes__list">
          {items.map((e) => (
            <NoteRow key={e.id} entry={e} store={store} />
          ))}
        </ul>
      )}
      {writing ? (
        <NoteForm store={store} scope={scope} />
      ) : (
        <button type="button" className="notes__open" onClick={() => setWriting(true)}>
          ＋ 메모·링크 쓰기
        </button>
      )}
    </section>
  );
}

function NoteForm({ store, scope }: { store: TripStore; scope: string }) {
  const [body, setBody] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  if (store.status === 'offline') return <p className="notes__error">지금은 저장할 수 없어요.</p>;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!body.trim() && !url.trim()) return;
    const failed = await store.add({ scope, body: body.trim(), url: url.trim() });
    setError(failed);
    if (!failed) {
      setBody('');
      setUrl('');
    }
  };
  return (
    <form className="notes__form" onSubmit={submit}>
      <label>
        <span>메모</span>
        <textarea
          value={body}
          rows={2}
          maxLength={4000}
          onChange={(e) => setBody(e.target.value)}
        />
      </label>
      <label>
        <span>링크 (선택)</span>
        <input
          type="url"
          inputMode="url"
          value={url}
          maxLength={500}
          placeholder="https://"
          onChange={(e) => setUrl(e.target.value)}
        />
      </label>
      {error && (
        <p className="notes__error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="notes__save">
        저장
      </button>
    </form>
  );
}

function NoteRow({ entry, store }: { entry: Entry; store: TripStore }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(entry.body);
  const [error, setError] = useState<string | null>(null);
  const text = label(entry);

  if (editing)
    return (
      <li className="note">
        <label>
          <span>메모 수정</span>
          <textarea
            value={draft}
            rows={2}
            maxLength={4000}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        {error && <p className="notes__error">{error}</p>}
        <div className="note__btns">
          <button
            type="button"
            onClick={async () => {
              const failed = await store.update(entry.id, { body: draft.trim() });
              setError(failed);
              if (!failed) setEditing(false);
            }}
          >
            수정 저장
          </button>
          <button type="button" onClick={() => setEditing(false)}>
            취소
          </button>
        </div>
      </li>
    );

  return (
    <li className="note">
      {entry.url ? (
        <a href={entry.url} target="_blank" rel="noreferrer noopener">
          {text}
        </a>
      ) : (
        <p>{text}</p>
      )}
      {entry.url && entry.body && <span className="note__url">{new URL(entry.url).hostname}</span>}
      <div className="note__btns">
        <button
          type="button"
          aria-label={`${text} 수정`}
          onClick={() => {
            setDraft(entry.body);
            setEditing(true);
          }}
        >
          수정
        </button>
        <button
          type="button"
          aria-label={`${text} 삭제`}
          onClick={() => void store.remove(entry.id)}
        >
          삭제
        </button>
      </div>
    </li>
  );
}

/** "+ 내 장소 추가": a place of my own, e.g. a ramen shop found on a blog. */
export function AddPlaceForm({ store, date }: { store: TripStore; date: string }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ title: '', time: '', body: '', url: '' });
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof f) => (e: { target: { value: string } }) =>
    setF({ ...f, [key]: e.target.value });

  if (!open)
    return (
      <button type="button" className="places__add" onClick={() => setOpen(true)}>
        + 내 장소 추가
      </button>
    );
  return (
    <form
      className="notes__form"
      aria-label="내 장소 추가"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!f.title.trim()) return setError('장소 이름을 적어 주세요.');
        const failed = await store.add({
          kind: 'place',
          scope: date,
          title: f.title.trim(),
          time: f.time.trim(),
          body: f.body.trim(),
          url: f.url.trim(),
        });
        setError(failed);
        if (!failed) {
          setF({ title: '', time: '', body: '', url: '' });
          setOpen(false);
        }
      }}
    >
      <label>
        <span>이름</span>
        <input value={f.title} maxLength={120} onChange={set('title')} />
      </label>
      <label>
        <span>시간 (선택)</span>
        <input
          value={f.time}
          inputMode="numeric"
          placeholder="12:30"
          maxLength={5}
          onChange={set('time')}
        />
      </label>
      <label>
        <span>메모</span>
        <textarea value={f.body} rows={2} maxLength={4000} onChange={set('body')} />
      </label>
      <label>
        <span>링크 (선택)</span>
        <input
          type="url"
          inputMode="url"
          value={f.url}
          maxLength={500}
          placeholder="https://"
          onChange={set('url')}
        />
      </label>
      {error && (
        <p className="notes__error" role="alert">
          {error}
        </p>
      )}
      <div className="note__btns">
        <button type="submit" className="notes__save">
          장소 저장
        </button>
        <button type="button" onClick={() => setOpen(false)}>
          닫기
        </button>
      </div>
    </form>
  );
}

/** My own stars (1–5) and one line about a place, kept once per place. */
export function ReviewForm({ store, scope }: { store: TripStore; scope: string }) {
  const existing = store.entries.find((e) => e.kind === 'review' && e.scope === scope);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [body, setBody] = useState(existing?.body ?? '');
  const [error, setError] = useState<string | null>(null);
  if (store.status === 'offline')
    return <p className="notes__error">지금은 후기를 저장할 수 없어요.</p>;
  return (
    <form
      className="notes__form"
      aria-label="내 후기"
      onSubmit={async (event) => {
        event.preventDefault();
        if (rating < 1) return setError('별점을 먼저 골라 주세요.');
        const failed = existing
          ? await store.update(existing.id, { rating, body: body.trim() })
          : await store.add({ kind: 'review', scope, rating, body: body.trim() });
        setError(failed);
      }}
    >
      <div className="stars" role="group" aria-label="별점">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={rating === n}
            aria-label={`별 ${n}개`}
            className={`star ${n <= rating ? 'is-on' : ''}`}
            onClick={() => setRating(n)}
          >
            ★
          </button>
        ))}
      </div>
      <label>
        <span>한 줄 후기</span>
        <input value={body} maxLength={200} onChange={(e) => setBody(e.target.value)} />
      </label>
      {error && (
        <p className="notes__error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="notes__save">
        후기 저장
      </button>
    </form>
  );
}

/**
 * 🔗 링크 모음 (사용자 2026-12-14: "메모에도 내가 넣은 링크들이 없다"): every link I saved anywhere in the
 * trip, in one list, each saying where it was saved (예약, 날짜, 장소…). Newest first.
 */
export function LinkList({
  store,
  whereOf,
}: {
  store: TripStore;
  /** "예약", "1월 12일 (화)", "나고야성" … from an entry's scope. */
  whereOf: (scope: string) => string;
}) {
  const links = store.entries.filter((e) => e.url).reverse();
  const host = (url: string) => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  };
  return (
    <section className="notes links" aria-label="링크 모음">
      <h2 className="notes__title">🔗 링크 모음</h2>
      {links.length ? (
        <ul className="links__list">
          {links.map((e) => (
            <li key={e.id}>
              <a href={e.url} target="_blank" rel="noreferrer noopener">
                <b>{e.title || host(e.url)}</b>
                <small>
                  {whereOf(e.scope)} · {host(e.url)}
                </small>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="trip-muted">
          예약 링크나 아래 메모에 붙인 링크가 여기 모여요. 아직 넣은 링크가 없어요.
        </p>
      )}
    </section>
  );
}
