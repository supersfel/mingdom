import { useState, type FormEvent, type ReactNode } from 'react';
import { formatDay, localDate, splitNote, type TripBooking } from '@mingdom/trips';
import type { Entry, TripStore } from './trip-store.ts';
import { EntryStatus } from './trips-entry-status.tsx';
import { dropDraft, hasDraft, useDraft } from './trips-draft.ts';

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
  const [writing, setWriting] = useState(
    // A note half written here is not hidden behind the button (#746).
    () => !compact || hasDraft(`${store.id}:note:${scope}`),
  );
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
  // Kept until saved (#485); offline it waits on this phone and goes once back (#384).
  const [text, setText, clearText] = useDraft(`${store.id}:note:${scope}`, '');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const { body, url } = splitNote(text);
    if (!body && !url) return;
    const failed = await store.add({ scope, body, url });
    setError(failed);
    if (!failed) clearText();
  };
  return (
    <form className="notes__form" onSubmit={submit}>
      <textarea
        aria-label="메모"
        value={text}
        rows={2}
        maxLength={4500}
        placeholder="메모를 적거나 링크를 붙여 넣어요"
        onChange={(e) => setText(e.target.value)}
      />
      {error && (
        <p className="notes__error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="notes__save" disabled={!text.trim()}>
        저장
      </button>
    </form>
  );
}

function NoteRow({ entry, store, tag }: { entry: Entry; store: TripStore; tag?: string }) {
  // The same key once a note written offline is sent and gets its server id (#746).
  const key = `${store.id}:edit:${entry.id.replace(/^q:/, '')}`;
  const [editing, setEditing] = useState(() => hasDraft(key));
  const [draft, setDraft, clearDraft] = useDraft(key, entry.body);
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
        {error && (
          <p className="notes__error" role="alert">
            {error}
          </p>
        )}
        <div className="note__btns">
          <button
            type="button"
            onClick={async () => {
              const failed = await store.update(entry.id, { body: draft.trim() });
              setError(failed);
              if (failed) return;
              clearDraft();
              setEditing(false);
            }}
          >
            수정 저장
          </button>
          <button
            type="button"
            onClick={() => {
              clearDraft();
              setError(null);
              setEditing(false);
            }}
          >
            취소
          </button>
        </div>
      </li>
    );

  return (
    <li className="note">
      {tag && <span className="note__tag">{tag}</span>}
      {entry.url ? (
        <a href={entry.url} target="_blank" rel="noreferrer noopener">
          {text}
        </a>
      ) : (
        <p>{text}</p>
      )}
      {entry.url && entry.body && <span className="note__url">{new URL(entry.url).hostname}</span>}
      <EntryStatus entry={entry} store={store} />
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
  const [f, setF, clearF] = useDraft(`${store.id}:place:${date}`, {
    title: '',
    time: '',
    body: '',
    url: '',
  });
  const [open, setOpen] = useState(() => Boolean(f.title || f.body || f.url || f.time));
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
          clearF();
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
  const key = `${store.id}:review:${scope}`;
  const [{ rating, body }, setReview] = useDraft(key, {
    rating: existing?.rating ?? 0,
    body: existing?.body ?? '',
  });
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
        if (!failed) dropDraft(key);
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
            onClick={() => setReview((r) => ({ ...r, rating: n }))}
          >
            ★
          </button>
        ))}
      </div>
      <label>
        <span>한 줄 후기</span>
        <input
          value={body}
          maxLength={200}
          onChange={(e) => setReview((r) => ({ ...r, body: e.target.value }))}
        />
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
  known = [],
}: {
  store: TripStore;
  /** Links that come with a known booking (기차 예약 확인·표 받는 법, 사용자 2026-12-15). */
  known?: readonly TripBooking[];
  /** "예약", "1월 12일 (화)", "나고야성" … from an entry's scope. */
  whereOf: (scope: string) => string;
}) {
  const links = store.entries.filter((e) => e.url && e.scope.startsWith('booking:')).reverse();
  // One row per link: the two trains share the lookup page.
  const fixed = known
    .flatMap((b) =>
      (b.links ?? []).map((l) => ({
        ...l,
        where: b.kind === 'train' ? '기차' : b.kind === 'tour' ? '버스투어' : b.what,
      })),
    )
    .filter((l, i, all) => all.findIndex((x) => x.url === l.url) === i);
  if (!links.length && !fixed.length) return null;
  const host = (url: string) => {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  };
  return (
    <section className="notes links" aria-label="예약 링크">
      <h2 className="notes__title">🔗 예약 링크</h2>
      <ul className="links__list">
        {fixed.map((l) => (
          <li key={l.url}>
            <a href={l.url} target="_blank" rel="noreferrer noopener">
              <b>{l.label}</b>
              <small>{[l.where, host(l.url)].filter(Boolean).join(' · ')}</small>
            </a>
          </li>
        ))}
        {links.map((e) => (
          <li key={e.id}>
            <a href={e.url} target="_blank" rel="noreferrer noopener">
              <b>{e.title || host(e.url)}</b>
              <small>
                {whereOf(e.scope)} · {host(e.url)}
              </small>
            </a>
            <EntryStatus entry={e} store={store} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The day an entry was written, in this phone's time zone; now while it waits offline. */
const writtenOn = (e: Entry) => localDate(e.created_at ? new Date(e.created_at) : new Date());

/**
 * 메모 (사용자 2026-12-14: "그냥 내가 올린 날 날짜로 들어가면 되는 거지, 스택으로 쌓이게"): one box
 * at the top, and everything I wrote below, newest first, under the day I wrote it.
 */
export function NoteFeed({
  store,
  whereOf,
}: {
  store: TripStore;
  /** "나고야성", "숙소" … for notes left on a place; '' for plain memos. */
  whereOf: (scope: string) => string;
}) {
  const today = localDate();
  const items = store.entries
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => (e.kind === 'note' || e.kind === 'link') && !e.scope.startsWith('booking:'))
    .sort((a, b) => {
      // Not sent yet (offline) counts as just now.
      const ka = a.e.created_at ?? '9999';
      const kb = b.e.created_at ?? '9999';
      return ka === kb ? b.i - a.i : ka < kb ? 1 : -1;
    })
    .map(({ e }) => e);
  const groups: { day: string; list: Entry[] }[] = [];
  for (const e of items) {
    const day = writtenOn(e);
    const last = groups.at(-1);
    if (last?.day === day) last.list.push(e);
    else groups.push({ day, list: [e] });
  }
  return (
    <section className="notes feed" aria-label="메모">
      <NoteForm store={store} scope={today} />
      {groups.length === 0 && (
        <p className="trip-muted">적은 메모와 링크가 날짜별로 여기 쌓여요.</p>
      )}
      {groups.map((g) => (
        <div key={g.day} className="feed__day">
          <h3 className="feed__date">
            {g.day === today ? `오늘 · ${formatDay(g.day)}` : formatDay(g.day)}
          </h3>
          <ul className="notes__list">
            {g.list.map((e) => (
              <NoteRow key={e.id} entry={e} store={store} tag={whereOf(e.scope)} />
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
