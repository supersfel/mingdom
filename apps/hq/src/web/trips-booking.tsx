import {
  STAYS,
  STAY_NIGHTS,
  bookingNight,
  chooseStay,
  markBooked,
  parseBooking,
  type KnownBooking,
  type Stay,
  type StayNight,
} from '@mingdom/trips';
import { useState } from 'react';
import type { Entry, TripStore } from './trip-store.ts';

/**
 * Bookings (사용자 2026-12-14: "여행 관련 메모에 이런 거 넣기 편하게"): paste a confirmation mail,
 * message or booking-site link once; the hotel, dates and booking number are read out for a check,
 * and saving marks that night group 예약 완료. Stored as a trip entry (scope `booking:<night>`),
 * on our server only, never in the repo.
 */
export const BOOKING_PREFIX = 'booking:';
export const isBooking = (e: Entry) => e.scope.startsWith(BOOKING_PREFIX);

const DAY = ['일', '월', '화', '수', '목', '금', '토'];
const short = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${DAY[d.getUTCDay()]})`;
};

/** Save a booking entry and mark that night group 예약 완료. Resolves to an error or null. */
export async function saveBooking(
  store: TripStore,
  b: {
    title: string;
    night: StayNight['id'] | null;
    stayId?: string;
    checkIn?: string;
    checkOut?: string;
    number?: string;
    room?: string;
    site?: string;
    url?: string;
  },
): Promise<string | null> {
  const body = [
    b.number && `예약번호 ${b.number}`,
    b.room && `객실 ${b.room}`,
    b.site && `예약 ${b.site}`,
  ]
    .filter(Boolean)
    .join('\n');
  const err = await store.add({
    kind: b.url ? 'link' : 'note',
    scope: `${BOOKING_PREFIX}${b.stayId && b.night ? b.night : 'other'}`,
    title: b.title,
    body,
    url: b.url ?? '',
    time: b.checkIn ? `${b.checkIn}~${b.checkOut ?? ''}` : '',
  });
  if (!err && b.stayId && b.night)
    store.setCourse(markBooked(chooseStay(store.course, b.night, b.stayId), b.night, true));
  return err;
}

/** A booking I already know about (from the chat), offered as one tap. */
export function KnownBookingOffer({
  store,
  known,
  stay,
}: {
  store: TripStore;
  known: KnownBooking;
  stay: Stay;
}) {
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="booking-offer">
      <p>
        <b>
          {known.site ? `${known.site}로 ` : ''}예약하신 {stay.name}
        </b>
        <span>
          {short(known.checkIn)} → {short(known.checkOut)}
          {known.room && ` · ${known.room}`}
        </span>
      </p>
      <button
        type="button"
        className="notes__save"
        onClick={() =>
          void saveBooking(store, {
            title: stay.name,
            night: known.night,
            stayId: stay.id,
            checkIn: known.checkIn,
            checkOut: known.checkOut,
            ...(known.room ? { room: known.room } : {}),
            ...(known.site ? { site: known.site } : {}),
          }).then(setError)
        }
      >
        내 예약으로 넣기
      </button>
      {error && (
        <p className="booking-paste__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function BookingPaste({
  store,
  stays = STAYS,
  nights = STAY_NIGHTS,
}: {
  store: TripStore;
  stays?: readonly Stay[];
  nights?: readonly StayNight[];
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [form, setForm] = useState({
    stayId: '',
    title: '',
    checkIn: '',
    checkOut: '',
    number: '',
    room: '',
    url: '',
    site: '',
  });
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const read = (next: string) => {
    setText(next);
    const b = parseBooking(next, stays);
    setForm((f) => ({
      ...f,
      stayId: b.stayId ?? f.stayId,
      checkIn: b.checkIn ?? f.checkIn,
      checkOut: b.checkOut ?? f.checkOut,
      number: b.number ?? f.number,
      room: b.room ?? f.room,
      url: b.url ?? f.url,
      site: b.site ?? f.site,
    }));
  };
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const stay = stays.find((s) => s.id === form.stayId);
  const night = form.checkIn ? bookingNight(form.checkIn, nights) : null;
  const save = async () => {
    const title = stay?.name ?? form.title.trim();
    if (!title) return setError('숙소나 예약 이름을 골라 주세요.');
    const err = await saveBooking(store, {
      title,
      night,
      ...(stay ? { stayId: stay.id } : {}),
      checkIn: form.checkIn,
      checkOut: form.checkOut,
      number: form.number,
      room: form.room,
      site: form.site,
      url: form.url,
    });
    if (err) return setError(err);
    setSaved(
      stay && night
        ? `${nights.find((n) => n.id === night)?.label}에 예약 완료로 넣었어요`
        : '예약을 저장했어요',
    );
    setError(null);
    setText('');
    setForm({
      stayId: '',
      title: '',
      checkIn: '',
      checkOut: '',
      number: '',
      room: '',
      url: '',
      site: '',
    });
    setOpen(false);
  };
  if (!open)
    return (
      <div className="booking-paste">
        <button type="button" className="booking-paste__open" onClick={() => setOpen(true)}>
          + 예약 넣기 <span>링크나 확인 메일·문자를 붙여 넣으면 알아서 채워요</span>
        </button>
        {saved && (
          <p className="booking-paste__done" role="status">
            {saved}
          </p>
        )}
      </div>
    );
  return (
    <section className="booking-paste is-open" aria-label="예약 넣기">
      <label className="booking-paste__field">
        <span>예약 링크나 확인 메일·문자</span>
        <textarea
          rows={4}
          value={text}
          placeholder="예: 아고다 '예약 확정' 화면 글자나 공유 링크를 통째로 붙여 넣기"
          onChange={(e) => read(e.target.value)}
        />
      </label>
      <div className="booking-paste__grid">
        <label>
          <span>숙소</span>
          <select value={form.stayId} onChange={set('stayId')}>
            <option value="">직접 입력 (항공·투어 등)</option>
            {stays.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        {!stay && (
          <label>
            <span>이름</span>
            <input
              value={form.title}
              onChange={set('title')}
              placeholder="예: 진에어 LJ 인천→나고야"
            />
          </label>
        )}
        <label>
          <span>체크인·출발</span>
          <input type="date" value={form.checkIn} onChange={set('checkIn')} />
        </label>
        <label>
          <span>체크아웃·도착</span>
          <input type="date" value={form.checkOut} onChange={set('checkOut')} />
        </label>
        <label>
          <span>예약번호</span>
          <input value={form.number} onChange={set('number')} inputMode="text" />
        </label>
        <label>
          <span>객실</span>
          <input value={form.room} onChange={set('room')} placeholder="예: 트윈룸 (금연)" />
        </label>
        <label className="booking-paste__wide">
          <span>링크</span>
          <input type="url" value={form.url} onChange={set('url')} />
        </label>
      </div>
      {stay && night && (
        <p className="booking-paste__hint">
          저장하면 <b>{nights.find((n) => n.id === night)?.label}</b>에 “{stay.short} 예약 완료”로
          표시돼요.
        </p>
      )}
      {error && (
        <p className="booking-paste__error" role="alert">
          {error}
        </p>
      )}
      <div className="booking-paste__actions">
        <button type="button" className="tool-chip" onClick={() => setOpen(false)}>
          닫기
        </button>
        <button type="button" className="notes__save" onClick={() => void save()}>
          예약 저장
        </button>
      </div>
    </section>
  );
}

/** A saved booking: what, when, booking number (copy), and the site link. */
export function BookingCard({ entry, store }: { entry: Entry; store: TripStore }) {
  const [copied, setCopied] = useState(false);
  const [from, to] = entry.time.split('~');
  const number = /예약번호 (\S+)/.exec(entry.body)?.[1];
  const rest = entry.body
    .split('\n')
    .filter((l) => !l.startsWith('예약번호'))
    .map((l) => l.replace(/^(객실|예약) /, ''))
    .join(' · ');
  return (
    <article className="booking-card" aria-label={`${entry.title} 예약`}>
      <p className="booking-card__top">
        <span className="tag tag--green">✓ 예약 완료</span>
        <strong>{entry.title}</strong>
      </p>
      {from && (
        <p className="booking-card__when">
          {short(from)}
          {to && ` → ${short(to)}`}
          {rest && <span> · {rest}</span>}
        </p>
      )}
      <div className="booking-card__actions">
        {number && (
          <button
            type="button"
            className="tool-chip"
            onClick={() =>
              void navigator.clipboard?.writeText(number).then(
                () => setCopied(true),
                () => setCopied(false),
              )
            }
          >
            {copied ? '복사했어요' : `예약번호 ${number}`}
          </button>
        )}
        {entry.url && (
          <a className="tool-chip" href={entry.url} target="_blank" rel="noreferrer noopener">
            예약 보기 ›
          </a>
        )}
        <button
          type="button"
          className="tool-chip booking-card__remove"
          onClick={() => {
            if (confirm('이 예약 메모를 지울까요?')) void store.remove(entry.id);
          }}
        >
          지우기
        </button>
      </div>
    </article>
  );
}

/** Every booking in one place (메모 탭), with the paste box. */
export function BookingList({ store }: { store: TripStore }) {
  const list = store.entries.filter(isBooking).sort((a, b) => a.time.localeCompare(b.time));
  return (
    <section className="booking-list" aria-label="예약">
      <h2 className="notes-view__title">예약</h2>
      {list.map((e) => (
        <BookingCard key={e.id} entry={e} store={store} />
      ))}
      <BookingPaste store={store} />
    </section>
  );
}
