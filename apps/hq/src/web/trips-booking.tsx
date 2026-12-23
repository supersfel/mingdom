import {
  BOOKING_PREFIX,
  STAYS,
  STAY_NIGHTS,
  bookingNight,
  bookingScope,
  chooseStay,
  mapUrl,
  markBooked,
  bookingChips,
  upcomingPayments,
  localDate,
  mergeBookings,
  withTypedAmounts,
  parseBooking,
  type BookingView,
  type Stay,
  type StayNight,
  type TripBooking,
} from '@mingdom/trips';
import { m } from 'motion/react';
import { useMemo, useState } from 'react';
import { itemVariants, listVariants } from './ui.tsx';
import type { Entry, TripStore } from './trip-store.ts';
import { EntryStatus } from './trips-entry-status.tsx';
import { hasDraft, useDraft } from './trips-draft.ts';

/**
 * Bookings (사용자 2026-12-14: "여행 관련 메모에 이런 거 넣기 편하게", "미리 낸 돈도 너가 알잖아").
 * What I already know (the flight, the Agoda hotel) shows as 예약 완료 with no tap. Anything else is
 * one paste: the text is read and shown back as a short summary to save; fields only on request.
 * Saved on our server only (scope `booking:<night|id|other>`), never in the repo.
 */
export { BOOKING_PREFIX };
export const isBooking = (e: Entry) => e.scope.startsWith(BOOKING_PREFIX);

const DAY = ['일', '월', '화', '수', '목', '금', '토'];
export const shortDay = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${DAY[d.getUTCDay()]})`;
};

/** Known and saved bookings as one list, each with the amount I typed in 지출 if any (#737). */
export function useBookings(store: TripStore, known: readonly TripBooking[] = []): BookingView[] {
  const saved = store.entries;
  return useMemo(
    () =>
      withTypedAmounts(
        mergeBookings(known, saved.filter(isBooking)),
        saved.filter((e) => e.kind === 'spend' && e.scope === 'trip'),
      ),
    [known, saved],
  );
}

/** Save a booking entry; a hotel booking also marks its night group. Resolves to an error or null. */
export async function saveBooking(
  store: TripStore,
  b: {
    title: string;
    scope: string;
    night?: StayNight['id'] | null;
    stayId?: string;
    checkIn?: string;
    checkOut?: string;
    number?: string;
    room?: string;
    site?: string;
    url?: string;
  },
): Promise<string | null> {
  // Dates go in the body: the time column only takes HH:MM (server rule).
  const body = [
    b.checkIn && `날짜 ${b.checkIn}~${b.checkOut ?? ''}`,
    b.number && `예약번호 ${b.number}`,
    b.room && `객실 ${b.room}`,
    b.site && `예약 ${b.site}`,
  ]
    .filter(Boolean)
    .join('\n');
  const err = await store.add({
    kind: b.url ? 'link' : 'note',
    scope: b.scope,
    title: b.title,
    body,
    url: b.url ?? '',
    time: '',
  });
  if (!err && b.stayId && b.night)
    store.setCourse(markBooked(chooseStay(store.course, b.night, b.stayId), b.night, true));
  return err;
}

const ICON = { flight: '✈️', stay: '🏨', train: '🚄', tour: '🚌', other: '🎫' } as const;

/** "1시간 50분" between two HH:MM on the same day. */
export const between = (from: string, to: string) => {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const d = m(to) - m(from);
  if (!(d > 0)) return '';
  const h = Math.floor(d / 60);
  return [h ? `${h}시간` : '', d % 60 ? `${d % 60}분` : ''].filter(Boolean).join(' ');
};

/** "특급 히다 5호 나고야 → 게로" → ["나고야", "게로"]. */
const ends = (title: string) => {
  const [a = '', b = ''] = title.split(' → ');
  return [a.split(' ').at(-1) ?? '', b.split(' ')[0] ?? ''];
};

/**
 * One booking, ready to show at the counter: what, when, the booking number (copy), the site.
 * A known booking without a number offers one small field for it.
 */
export function BookedCard({
  b,
  store,
  stay,
  known,
  titleId,
}: {
  b: BookingView;
  store: TripStore;
  stay?: Stay | undefined;
  known?: TripBooking | undefined;
  /** Set when the card is the whole sheet (일정 → 예약, #567). */
  titleId?: string | undefined;
}) {
  const [copied, setCopied] = useState(false);
  const draft = `${store.id}:number:${b.key}`;
  const [adding, setAdding] = useState(() => hasDraft(draft));
  const [number, setNumber, clearNumber] = useDraft(draft, '');
  const [error, setError] = useState<string | null>(null);
  const entry = b.entryId ? store.entries.find((e) => e.id === b.entryId) : undefined;
  // Not on the server yet: never shown as done (#475).
  const unsent = Boolean(entry?.pending) && !known;
  const when = (iso: string, time?: string) => `${shortDay(iso)}${time ? ` ${time}` : ''}`;
  const saveNumber = async () => {
    const text = number.trim();
    if (!text || !known) return;
    // One box for either (사용자 2026-12-14 "내가 넣은 링크"): a link, a number, or a pasted mail with both.
    const read = parseBooking(text, []);
    const url = read.url ?? (/^https?:\/\//.test(text) ? text : undefined);
    const n = read.number ?? (url ? undefined : text.slice(0, 40));
    const saved = b.entryId ? store.entries.find((e) => e.id === b.entryId) : undefined;
    // Already saved one (e.g. the number): add to it instead of a second entry.
    const err = saved
      ? await store.update(saved.id, {
          ...(n && !b.number
            ? { body: [`예약번호 ${n}`, saved.body].filter(Boolean).join('\n') }
            : {}),
          ...(url ? { url } : {}),
        })
      : await saveBooking(store, {
          title: known.title,
          scope: bookingScope(known),
          ...(known.from ? { checkIn: known.from, checkOut: known.to } : {}),
          ...(n ? { number: n } : {}),
          ...(url ? { url } : {}),
        });
    setError(err);
    if (err) return;
    clearNumber();
    setAdding(false);
  };
  // A ride on one day (train): when → when with the trip time, like a ticket (사용자 2026-12-15).
  const ride = b.fromTime && b.toTime && b.from === b.to && b.kind !== 'stay';
  const [fromPlace, toPlace] = ends(b.title);
  // A hotel: check-in → check-out big, nights between (#576).
  const nights =
    b.kind === 'stay' && b.from && b.to
      ? Math.round((Date.parse(b.to) - Date.parse(b.from)) / 86400000)
      : 0;
  const chips = bookingChips(b, localDate(new Date()));
  const other = Boolean(b.account?.other);
  const more = [
    b.detail,
    b.paid?.basis ?? (b.estimate ? `예상 · ${b.estimate.basis}` : undefined),
    stay?.near,
  ].filter((x): x is string => Boolean(x));
  return (
    <article
      className={`booked${unsent ? ' is-unsent' : ''}${other ? ' booked--other' : ''}`}
      aria-label={`${b.title} 예약`}
    >
      <section className="booked__ticket" aria-label="예약한 표">
        <p className="booked__top">
          <span className="booked__icon" aria-hidden>
            {ICON[b.kind]}
          </span>
          {!unsent && <span className="tag tag--green">✓ 예약 완료</span>}
        </p>
        <h3 className="booked__title" id={titleId}>
          {b.title}
        </h3>
        {ride ? (
          <div className="ticket__route">
            <p>
              <b>{b.fromTime}</b>
              <small>{fromPlace}</small>
            </p>
            <span className="ticket__dur">{between(b.fromTime!, b.toTime!)}</span>
            <p>
              <b>{b.toTime}</b>
              <small>{toPlace}</small>
            </p>
          </div>
        ) : nights > 0 && b.fromTime && b.toTime ? (
          <div className="ticket__route booked__stay">
            <p>
              <b>{b.fromTime}</b>
              <small>{shortDay(b.from)} 체크인</small>
            </p>
            <span className="ticket__dur">{nights}박</span>
            <p>
              <b>{b.toTime}</b>
              <small>{shortDay(b.to)} 체크아웃</small>
            </p>
          </div>
        ) : (
          b.from && (
            <p className="booked__when">
              {when(b.from, b.fromTime)}
              {b.to && b.to !== b.from && ` → ${when(b.to, b.toTime)}`}
            </p>
          )
        )}
        {b.seat && <p className="booked__seat">{b.seat}</p>}
      </section>
      {chips.length > 0 && (
        <m.ul
          className="booked__chips"
          aria-label="핵심 정보"
          variants={listVariants}
          initial="hidden"
          animate="show"
        >
          {chips.map((c) => (
            <m.li key={c.kind} variants={itemVariants}>
              {c.copy ? (
                <m.button
                  type="button"
                  className={`booked-chip booked-chip--${c.tone} booked-chip--copy`}
                  aria-label={copied ? '복사했어요' : `${c.label} ${c.value} 복사`}
                  whileTap={{ scale: 0.96 }}
                  onClick={() =>
                    void navigator.clipboard?.writeText(c.value).then(
                      () => setCopied(true),
                      () => setCopied(false),
                    )
                  }
                >
                  <small>{copied ? '복사했어요 ✓' : `${c.label} · 눌러서 복사`}</small>
                  <b>{c.value}</b>
                </m.button>
              ) : (
                <div className={`booked-chip booked-chip--${c.tone}`}>
                  <small>{c.label}</small>
                  <b>{c.value}</b>
                </div>
              )}
            </m.li>
          ))}
        </m.ul>
      )}
      {b.steps && (
        <section className="booked__steps-box">
          <h4 className="ticket-steps__title">당일 순서</h4>
          <ol className="booked__steps" aria-label="당일 순서">
            {b.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>
      )}
      {stay?.access && (
        <p className="booked__way">
          <span aria-hidden>🚶</span> {stay.access}
        </p>
      )}
      <EntryStatus entry={entry} store={store} />
      {adding ? (
        <form
          className="booked__number"
          onSubmit={(e) => {
            e.preventDefault();
            void saveNumber();
          }}
        >
          <input
            aria-label="예약번호나 링크"
            placeholder="예약번호나 예약 링크"
            value={number}
            maxLength={2000}
            autoFocus
            onChange={(e) => setNumber(e.target.value)}
          />
          <button type="submit" className="notes__save" disabled={!number.trim()}>
            저장
          </button>
        </form>
      ) : (
        <div className="booked__actions">
          {b.url && (
            <a
              className="tool-chip booked__primary"
              href={b.url}
              target="_blank"
              rel="noreferrer noopener"
            >
              예약 보기
            </a>
          )}
          {known && (!b.number || !b.url) && (
            <button type="button" className="tool-chip" onClick={() => setAdding(true)}>
              + {!b.number && !b.url ? '예약번호·링크' : !b.number ? '예약번호' : '예약 링크'}
            </button>
          )}
          {stay && (
            <a
              className="tool-chip"
              href={mapUrl(stay.map)}
              target="_blank"
              rel="noreferrer noopener"
            >
              구글맵
            </a>
          )}
          {b.links?.map((l, i) => (
            <a
              key={l.url}
              // The booking page is the one to tap first when no link of mine was saved (#576).
              className={`tool-chip${!b.url && i === 0 ? ' booked__primary' : ''}`}
              href={l.url}
              target="_blank"
              rel="noreferrer noopener"
            >
              {l.label}
            </a>
          ))}
          {b.entryId && !known && (
            <button
              type="button"
              className="tool-chip booked__remove"
              onClick={() => {
                if (confirm('이 예약을 지울까요?')) void store.remove(b.entryId!);
              }}
            >
              지우기
            </button>
          )}
        </div>
      )}
      {more.length > 0 && (
        <details className="booked__more">
          <summary>자세히 (방·규정·금액 근거)</summary>
          {more.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </details>
      )}
      {error && (
        <p className="booking-paste__error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}

/**
 * Paste once (사용자 2026-12-14 "폼이 복잡하면 어떻게 쓰냐"): one box, then a short summary of what
 * was read to save. The hotel is a tap when it was not recognized; dates and number are only edited
 * on request.
 */
export function BookingPaste({
  store,
  stays = STAYS,
  nights = STAY_NIGHTS,
  night: only,
  preset,
  label = '+ 예약 넣기',
}: {
  store: TripStore;
  stays?: readonly Stay[];
  nights?: readonly StayNight[];
  /** Restrict to one night group (the hotel choice shows only its candidates). */
  night?: StayNight['id'];
  /** The hotel already chosen for that night. */
  preset?: string | undefined;
  label?: string;
}) {
  // What I was typing stays until saved or closed (#485), and reopens the box.
  const draft = `${store.id}:booking:${only ?? 'other'}`;
  const [open, setOpen] = useState(() => hasDraft(`${draft}:text`) || hasDraft(`${draft}:form`));
  const [text, setText, clearText] = useDraft(`${draft}:text`, '');
  const [fix, setFix] = useState(false);
  const empty = { stayId: null as string | null, title: '', checkIn: '', checkOut: '', number: '' };
  const [form, setForm, clearForm] = useDraft(`${draft}:form`, empty);
  const [extra, setExtra, clearExtra] = useDraft(`${draft}:extra`, { room: '', url: '', site: '' });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const pool = only ? stays.filter((s) => s.nights.includes(only)) : stays;
  const read = (next: string) => {
    setText(next);
    const b = parseBooking(next, pool);
    setForm((f) => ({
      ...f,
      stayId: b.stayId ?? f.stayId,
      checkIn: b.checkIn ?? f.checkIn,
      checkOut: b.checkOut ?? f.checkOut,
      number: b.number ?? f.number,
    }));
    setExtra((x) => ({
      room: b.room ?? x.room,
      url: b.url ?? x.url,
      site: b.site ?? x.site,
    }));
  };
  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) read(t);
    } catch {
      setError('붙여넣기가 막혀 있어요. 아래 칸을 길게 눌러 붙여 넣어 주세요.');
    }
  };
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  // null: the hotel chosen for this night (it can change after this box is first drawn)
  const stay = pool.find((s) => s.id === (form.stayId ?? preset));
  const night = only ?? (form.checkIn ? bookingNight(form.checkIn, nights) : null);
  const close = () => {
    setOpen(false);
    clearText();
    setFix(false);
    clearForm();
    clearExtra();
    setError(null);
  };
  const save = async () => {
    const title = stay?.name ?? form.title.trim();
    if (!title) return setError(only ? '어느 숙소인지 골라 주세요.' : '무슨 예약인지 적어 주세요.');
    const err = await saveBooking(store, {
      title,
      scope: `${BOOKING_PREFIX}${stay && night ? night : 'other'}`,
      night,
      ...(stay ? { stayId: stay.id } : {}),
      checkIn: form.checkIn,
      checkOut: form.checkOut,
      number: form.number.trim(),
      ...extra,
    });
    if (err) return setError(err);
    setSaved(`${title} 예약을 넣었어요`);
    close();
  };
  if (!open)
    return (
      <div className="booking-paste">
        <button type="button" className="booking-paste__open" onClick={() => setOpen(true)}>
          {label}
        </button>
        {saved && (
          <p className="booking-paste__done" role="status">
            {saved}
          </p>
        )}
      </div>
    );
  const read1 = Boolean(text.trim());
  return (
    <section className="booking-paste is-open" aria-label="예약 넣기">
      <div className="booking-paste__head">
        <p className="booking-paste__ask">확인 메일·문자나 예약 링크를 붙여 넣어 주세요</p>
        {typeof navigator !== 'undefined' &&
          typeof navigator.clipboard?.readText === 'function' && (
            <button type="button" className="tool-chip" onClick={() => void paste()}>
              붙여넣기
            </button>
          )}
      </div>
      <textarea
        aria-label="예약 내용"
        rows={3}
        value={text}
        placeholder="예약 확정 화면의 글자를 통째로"
        onChange={(e) => read(e.target.value)}
      />

      {(read1 || only) && (
        <dl className="booking-paste__read" aria-label="읽은 내용">
          <div>
            <dt>{only ? '숙소' : '예약'}</dt>
            <dd>
              {stay ? (
                <b>{stay.name}</b>
              ) : (
                <>
                  {/* A tour or a ticket on a hotel night is still its own booking: the name field
                      always stays, hotels are an extra tap (#475). */}
                  {!only && (
                    <input
                      aria-label="예약 이름"
                      value={form.title}
                      placeholder="예: 시라카와고 버스투어"
                      onChange={set('title')}
                    />
                  )}
                  {pool.length > 0 && (only || night) && (
                    <span className="booking-paste__pick" role="group" aria-label="어느 숙소예요?">
                      {!only && <span className="booking-paste__hint">숙소 예약이면</span>}
                      {pool
                        .filter((s) => !night || s.nights.includes(night))
                        .map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            className="trip-chip"
                            onClick={() => setForm((f) => ({ ...f, stayId: s.id }))}
                          >
                            {s.short}
                          </button>
                        ))}
                    </span>
                  )}
                </>
              )}
            </dd>
          </div>
          <div>
            <dt>날짜</dt>
            <dd>
              {form.checkIn
                ? `${shortDay(form.checkIn)}${form.checkOut ? ` → ${shortDay(form.checkOut)}` : ''}`
                : '못 찾았어요'}
            </dd>
          </div>
          <div>
            <dt>예약번호</dt>
            <dd>{form.number || '못 찾았어요'}</dd>
          </div>
          {extra.room && (
            <div>
              <dt>객실</dt>
              <dd>{extra.room}</dd>
            </div>
          )}
        </dl>
      )}

      {fix && (
        <div className="booking-paste__grid">
          <label>
            <span>시작</span>
            <input type="date" value={form.checkIn} onChange={set('checkIn')} />
          </label>
          <label>
            <span>끝</span>
            <input type="date" value={form.checkOut} onChange={set('checkOut')} />
          </label>
          <label className="booking-paste__wide">
            <span>예약번호</span>
            <input value={form.number} onChange={set('number')} />
          </label>
          {stay && (
            <button
              type="button"
              className="tool-chip booking-paste__wide"
              onClick={() => setForm((f) => ({ ...f, stayId: '' }))}
            >
              다른 숙소로 바꾸기
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="booking-paste__error" role="alert">
          {error}
        </p>
      )}
      <div className="booking-paste__actions">
        <button type="button" className="tool-chip" onClick={close}>
          닫기
        </button>
        {!fix && (read1 || only) && (
          <button type="button" className="tool-chip" onClick={() => setFix(true)}>
            고치기
          </button>
        )}
        <button
          type="button"
          className="notes__save"
          disabled={!stay && !form.title.trim()}
          onClick={() => void save()}
        >
          저장
        </button>
      </div>
    </section>
  );
}

/** Every booking in one place (메모 탭): known ones first by date, then a paste box for the rest. */
export function BookingList({
  store,
  known = [],
  stays = STAYS,
}: {
  store: TripStore;
  known?: readonly TripBooking[];
  stays?: readonly Stay[];
}) {
  const list = useBookings(store, known);
  const upcoming = upcomingPayments(list, localDate(new Date()));
  return (
    <section className="booking-list" aria-label="예약">
      {upcoming.length > 0 && (
        <section className="pay-soon" aria-labelledby="pay-soon-title">
          <h3 className="pay-soon__title" id="pay-soon-title">
            앞으로 나갈 돈
          </h3>
          <ul>
            {upcoming.map((p) => (
              <li key={p.key}>
                <span className="pay-soon__day">{shortDay(p.on)}</span>
                <span className="pay-soon__what">
                  <b>{p.amount}</b>
                  <small>
                    {p.title} · {p.how}
                  </small>
                  <small className="pay-soon__card">💳 {p.card}</small>
                </span>
              </li>
            ))}
          </ul>
          <p className="pay-soon__note">
            미리 충전할 곳은 없어요. 모두 신용카드라 한도만 넉넉하면 돼요.
          </p>
        </section>
      )}
      {list.map((b) => (
        <BookedCard
          key={b.key}
          b={b}
          store={store}
          stay={stays.find((s) => s.id === b.stayId)}
          known={known.find((k) => k.id === b.key)}
        />
      ))}
      <BookingPaste store={store} stays={stays} label="+ 다른 예약 넣기" />
    </section>
  );
}
