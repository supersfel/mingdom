import { useState, type FormEvent } from 'react';
import type { Entry, TripStore } from './trip-store.ts';

const label = (e: Entry) => e.body || e.title || e.url;

/** Notes and links for one place in the trip: the whole trip, a day, or a candidate. */
export function NotesPanel({
  store,
  scope,
  name,
  heading,
}: {
  store: TripStore;
  scope: string;
  name: string;
  heading?: string;
}) {
  const items = store.entries.filter((e) => e.scope === scope && e.kind !== 'place');
  return (
    <section className="notes" aria-label={name}>
      {heading && <h2 className="notes__title">{heading}</h2>}
      {items.length > 0 && (
        <ul className="notes__list">
          {items.map((e) => (
            <NoteRow key={e.id} entry={e} store={store} />
          ))}
        </ul>
      )}
      <NoteForm store={store} scope={scope} />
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
