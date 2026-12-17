import { m } from 'motion/react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  SITUATIONS,
  TAG_LABEL,
  addToDay,
  defaultStop,
  formatDay,
  mapEmbedUrl,
  mapUrl,
  optionsFor,
  pickPlace,
  picksOf,
  placeStatus,
  closedText,
  removeFromDay,
  reviewUrl,
  blogUrl,
  unpickPlace,
  unplaced,
  type Day,
  type DayBudget,
  type Place,
  type PlaceCategory,
  type PlanItem,
  type SwapOption,
  type Tag,
  type TripBooking,
} from '@mingdom/trips';
import { WALK_LABEL, youtubeUrl, type YoutubePick } from '@mingdom/trips';
import { BottomSheet, useWide } from './tickets.tsx';
import type { TripStore } from './trip-store.ts';
import { NotesPanel, ReviewForm } from './trips-notes.tsx';
import { PlaceReviews } from './trips-reviews.tsx';
import { itemVariants, listVariants } from './ui.tsx';

export const KIND_ICON: Record<NonNullable<PlanItem['kind']>, string> = {
  flight: '✈️',
  train: '🚆',
  bus: '🚌',
  stay: '♨️',
  food: '🍱',
  sight: '📍',
};

export const CATEGORY_LABEL: Record<PlaceCategory, string> = {
  sight: '🏯 둘러보기',
  view: '🌇 전망·야경',
  indoor: '🏛️ 실내',
  activity: '🧗 체험',
  food: '🍜 맛집',
  cafe: '☕ 카페·쉬기',
  shop: '🛍️ 쇼핑',
  onsen: '♨️ 온천',
};

/** Where the picked place went, or why it could not go anywhere (null when not picked). */
export function pickNoteOf(place: Place, store: TripStore, budgets: DayBudget[]) {
  const { course } = store;
  if (!picksOf(course).includes(place.id)) return null;
  const placedOn = Object.keys(course).find(
    (k) => /^\d{4}-/.test(k) && course[k]?.includes(place.id),
  );
  return placedOn
    ? { ok: true, text: `${formatDay(placedOn)} 일정에 넣었어요` }
    : {
        ok: false,
        text: unplaced(course, budgets, store.places).find((u) => u.id === place.id)?.why ?? '',
      };
}

/** ♡ / ♥: picking puts the place on a day by itself (#pick). */
export function PickButton({
  place,
  store,
  budgets,
  big = false,
}: {
  place: Place;
  store: TripStore;
  budgets: DayBudget[];
  big?: boolean;
}) {
  const { course, setCourse } = store;
  const picked = picksOf(course).includes(place.id);
  return (
    <m.button
      type="button"
      className={`pick ${picked ? 'is-picked' : ''} ${big ? 'pick--big' : ''}`}
      aria-pressed={picked}
      aria-label={`${place.name} ${picked ? '고르기 취소' : '고르기'}`}
      whileTap={{ scale: 0.9 }}
      onClick={() =>
        setCourse(
          picked
            ? unpickPlace(course, place.id)
            : pickPlace(course, place, budgets, store.places).course,
        )
      }
    >
      <span aria-hidden>{picked ? '♥' : '♡'}</span>
      {big && <span>{picked ? '골랐어요' : '고르기'}</span>}
    </m.button>
  );
}

/** "가는 법" (sourced, #176) and the estimated stay, as rows of a place's facts list. */
export function PlaceTrip({ place }: { place: Place }) {
  return (
    <>
      <dt>가는 법</dt>
      <dd>
        {place.access ? (
          <>
            {place.access.text}{' '}
            <a className="place__cite" href={place.access.source} target="_blank" rel="noreferrer">
              출처
            </a>
          </>
        ) : (
          '아직 확인 못 함 — 구글맵 길찾기로'
        )}
      </dd>
      {place.stay && (
        <>
          <dt>머무는 시간</dt>
          <dd>약 {place.stay}분 (예상)</dd>
        </>
      )}
    </>
  );
}

/** A free-licensed photo with the credit its license asks for (nothing when there is none). */
export function PlacePhoto({ place }: { place: Place }) {
  if (!place.photo) return null;
  const { photo } = place;
  return (
    <figure className="place__photo">
      {photo.subject && <span className="place__photo-subject">{photo.subject}</span>}
      <img
        src={photo.src}
        width={photo.w}
        height={photo.h}
        alt={`${place.name} 사진`}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
      />
      <figcaption>
        <a href={photo.page} target="_blank" rel="noreferrer">
          사진: {photo.credit}
        </a>
        {' · '}
        {photo.licenseUrl ? (
          <a href={photo.licenseUrl} target="_blank" rel="noreferrer">
            {photo.license}
          </a>
        ) : (
          photo.license
        )}
      </figcaption>
    </figure>
  );
}

/** One day: the timetable on the left; the picked time's map and swap options on the right. */
export function DayView({ day, index }: { day: Day; index: number }) {
  const wide = useWide();
  const panelRef = useRef<HTMLElement>(null);
  const [stopIndex, setStopIndex] = useState(() => defaultStop(day));
  const [focus, setFocus] = useState<SwapOption | null>(null);
  const stop = day.plan[stopIndex];

  const pickStop = (i: number, scroll: boolean) => {
    setStopIndex(i);
    setFocus(null);
    // Folded, the panel sits below the timetable: bring it into view.
    if (scroll && !wide) panelRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  const place = focus
    ? { name: focus.title, query: focus.map }
    : stop?.map
      ? { name: stop.title, query: stop.map }
      : null;

  return (
    <m.div className="trip__board" variants={listVariants} initial="hidden" animate="show">
      <DayPlan day={day} index={index} selected={stopIndex} onPick={(i) => pickStop(i, true)} />
      <m.section
        ref={panelRef}
        variants={itemVariants}
        className="trip-options"
        aria-label="갈아탈 옵션"
      >
        {place && <PlaceMap name={place.name} query={place.query} />}
        {stop && (
          <Options
            day={day}
            stop={stop}
            focusId={focus?.id ?? null}
            onFocus={(o) => {
              setFocus(o);
              if (!wide) panelRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
            }}
            onJump={(i) => pickStop(i, false)}
          />
        )}
      </m.section>
    </m.div>
  );
}

export function PlaceMap({ name, query }: { name: string; query: string }) {
  // The link never wraps; a long name gets the ellipsis instead (사용자 2026-12-15 폰 캡처).
  return (
    <div className="card trip-map">
      <div className="trip-map__head">
        <p className="trip-map__name">📍 {name}</p>
        <a className="map-link" href={mapUrl(query)} target="_blank" rel="noopener noreferrer">
          구글맵에서 열기
        </a>
      </div>
      <iframe
        className="trip-map__frame"
        key={query}
        src={mapEmbedUrl(query)}
        title={`${name} 지도`}
        loading="lazy"
        referrerPolicy="no-referrer"
        allowFullScreen
      />
    </div>
  );
}

function DayPlan({
  day,
  index,
  selected,
  onPick,
}: {
  day: Day;
  index: number;
  selected: number;
  onPick: (i: number) => void;
}) {
  const undecided = day.plan.some((p) => !p.fixed);
  return (
    <m.section variants={itemVariants} className="card trip-plan" aria-label="일정">
      <p className="eyebrow">
        {index + 1}일 차 · {formatDay(day.date)}
      </p>
      <h2>{day.title}</h2>
      {undecided && day.plan.length > 0 && (
        <p className="trip-badge trip-candidate">처음 짠 추천 계획</p>
      )}
      {day.plan.length === 0 ? (
        <p className="trip-muted">아직 일정이 없어요.</p>
      ) : (
        <ol className="timeline">
          {day.plan.map((item, i) => (
            <li key={i}>
              <button
                type="button"
                className={`timeline__stop ${i === selected ? 'is-selected' : ''}`}
                aria-pressed={i === selected}
                aria-label={`${item.time} ${item.title}`.trim()}
                onClick={() => onPick(i)}
              >
                <span className="timeline__time">{item.time || '·'}</span>
                <span className="timeline__icon" aria-hidden>
                  {item.kind ? KIND_ICON[item.kind] : '•'}
                </span>
                <span className="timeline__what">
                  <span className="timeline__title">{item.title}</span>
                  {item.note && <span className="timeline__note">{item.note}</span>}
                  {(item.fixed || item.options?.length) && (
                    <span className="timeline__actions">
                      {item.fixed && <span className="trip-badge trip-fixed">확정</span>}
                      {item.options?.length ? (
                        <span className="trip-badge trip-tag">옵션 {item.options.length}</span>
                      ) : null}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </m.section>
  );
}

export function Options({
  day,
  stop,
  focusId,
  onFocus,
  onJump,
}: {
  day: Day;
  stop: PlanItem;
  focusId: string | null;
  onFocus: (o: SwapOption) => void;
  onJump: (i: number) => void;
}) {
  const [tag, setTag] = useState<Tag | null>(null);
  const shown = useMemo(() => optionsFor(stop, tag), [stop, tag]);
  const withOptions = day.plan.map((p, i) => ({ p, i })).filter(({ p }) => p.options?.length);

  return (
    <>
      <div className="section__head">
        <h2>갈아탈 옵션</h2>
        <span className="trip-muted">
          {stop.time} {stop.title}
        </span>
      </div>
      {!stop.options?.length ? (
        <div className="card trip-none">
          <p className="trip-muted">이 시간엔 갈아탈 옵션이 없어요.</p>
          {withOptions.map(({ p, i }) => (
            <m.button
              key={i}
              type="button"
              className="pill-button"
              aria-label={`${p.time} ${p.title} 옵션 보기`}
              whileTap={{ scale: 0.94 }}
              onClick={() => onJump(i)}
            >
              {p.time} {p.title} 옵션 보기 →
            </m.button>
          ))}
        </div>
      ) : (
        <>
          {stop.optionsWhen && <p className="trip-muted">{stop.optionsWhen}</p>}
          <div className="trip-filters">
            {SITUATIONS.map((s) => (
              <m.button
                key={s.tag}
                type="button"
                className={`trip-filter ${tag === s.tag ? 'is-active' : ''}`}
                aria-pressed={tag === s.tag}
                title={s.hint}
                whileTap={{ scale: 0.94 }}
                onClick={() => setTag((t) => (t === s.tag ? null : s.tag))}
              >
                {s.label}
              </m.button>
            ))}
          </div>
          {shown.length === 0 ? (
            <p className="card trip-muted">
              이 시간엔 맞는 옵션이 없어요. 다른 상황을 골라 보세요.
            </p>
          ) : (
            shown.map((o) => (
              <article
                key={o.id}
                className={`card trip-option ${o.id === focusId ? 'is-focused' : ''}`}
              >
                <div className="trip-option__head">
                  <span className="trip-option__label" aria-label={`옵션 ${o.label}`}>
                    {o.label}
                  </span>
                  <h3>{o.title}</h3>
                </div>
                <p className="trip-option__pick">{o.pick}</p>
                <p className="trip-option__detail">{o.detail}</p>
                <div className="trip-option__foot">
                  {o.access && <span className="trip-option__access">🚶 {o.access}</span>}
                  <m.button
                    type="button"
                    className="map-link"
                    aria-pressed={o.id === focusId}
                    aria-label={`${o.title} 지도에서 보기`}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => onFocus(o)}
                  >
                    <span aria-hidden>📍</span> 지도
                  </m.button>
                  {o.tags.map((t) => (
                    <span key={t} className="trip-badge trip-tag">
                      {TAG_LABEL[t]}
                    </span>
                  ))}
                </div>
              </article>
            ))
          )}
        </>
      )}
    </>
  );
}

export function Disclosure({
  label,
  children,
  open: startOpen = false,
  name,
}: {
  label: string;
  children: ReactNode;
  open?: boolean;
  /** Spoken name when the visible label is short ("📝 메모" → "나고야성 메모"). */
  name?: string;
}) {
  const [open, setOpen] = useState(startOpen);
  return (
    <div className={`disclosure ${open ? 'is-open' : ''}`}>
      <button
        type="button"
        className="disclosure__toggle"
        aria-expanded={open}
        aria-label={name}
        onClick={() => setOpen(!open)}
      >
        <span>{label}</span>
        <span className="disclosure__chev" aria-hidden>
          ›
        </span>
      </button>
      {open && <div className="disclosure__body">{children}</div>}
    </div>
  );
}

/**
 * Everything about one place, the same in 후보 and 일정: photo, what it is, that day's status, the
 * facts, ♥, links, my review, memos, sources and the map. `actions` adds the 일정 controls.
 */
export function PlaceDetail({
  place,
  date,
  store,
  budgets,
  titleId,
  actions,
  stop,
  showAddToDay = false,
}: {
  place: Place;
  date: string;
  store: TripStore;
  budgets: DayBudget[];
  titleId?: string | undefined;
  /** Controls for a place that is in the day (move, other day, remove). */
  actions?: ReactNode;
  /** The first plan's idea for this place, whose swap options are shown. */
  stop?: PlanItem | undefined;
  /** 후보: put it on the day being viewed by hand. */
  showAddToDay?: boolean;
}) {
  const { course, setCourse } = store;
  const [focus, setFocus] = useState<SwapOption | null>(null);
  const status = placeStatus(place, date);
  const note = pickNoteOf(place, store, budgets);
  const review = store.entries.find((e) => e.kind === 'review' && e.scope === place.id);
  const memoCount = store.entries.filter(
    (e) => e.scope === place.id && (e.kind === 'note' || e.kind === 'link'),
  ).length;
  const chosen = course[date]?.includes(place.id) ?? false;
  const mine = place.id.startsWith('u:');
  return (
    <article className="pd" aria-label={place.name}>
      <PlacePhoto place={place} />
      <div className="pd__head">
        <div>
          <h3 className="pd__name" id={titleId}>
            {place.name}
          </h3>
          <div className="pd__tags">
            {!mine && <span className="tag">{CATEGORY_LABEL[place.category]}</span>}
            {place.stay && <span className="tag">약 {place.stay}분</span>}
            {place.walk && (
              <span
                className={`tag ${place.walk === 'easy' ? 'tag--green' : place.walk === 'much' ? 'tag--warn' : ''}`}
                title="엄마랑 갈 때 기준, 제 어림이에요"
              >
                {WALK_LABEL[place.walk]}
              </span>
            )}
            {place.youtube && <span className="tag tag--yt">▶ 유튜브픽</span>}
            {status.kind === 'closed' && <span className="tag tag--red">이날 휴관</span>}
            {status.kind === 'check' && <span className="tag tag--warn">확인 필요</span>}
          </div>
        </div>
        <PickButton place={place} store={store} budgets={budgets} big />
      </div>
      {note && (
        <p className={`pd__note ${note.ok ? '' : 'is-warn'}`} role="status">
          {note.text}
        </p>
      )}
      {place.blurb && <p className="pd__blurb">{place.blurb}</p>}
      {place.rank && (
        <p className="pd__rank">
          <b>추천 {place.rank.n}위</b> {place.rank.why}
        </p>
      )}
      {place.youtube && <YoutubeNote pick={place.youtube} />}
      <PlaceReviews place={place} />
      {status.kind !== 'open' && <p className="pd__why">{status.why}</p>}
      {review && (
        <p className="place__review">
          내 별점 ★{review.rating}
          {review.body ? ` · ${review.body}` : ''}
        </p>
      )}
      <dl className="pd__facts">
        <dt>영업</dt>
        <dd>{place.hours ?? '아직 확인 못 함'}</dd>
        {place.price && (
          <>
            <dt>요금</dt>
            <dd>{place.price}</dd>
          </>
        )}
        <PlaceTrip place={place} />
      </dl>
      {actions}
      <div className="pd__links">
        <a href={mapUrl(place.map)} target="_blank" rel="noreferrer">
          📍 구글맵
        </a>
        <a href={reviewUrl(place)} target="_blank" rel="noreferrer">
          후기 보기
        </a>
        {showAddToDay && (chosen || !picksOf(course).includes(place.id)) && (
          <button
            type="button"
            className={`pd__add ${chosen ? 'is-chosen' : ''}`}
            aria-label={`${place.name} ${chosen ? '일정에서 빼기' : '일정에 담기'}`}
            onClick={() =>
              setCourse(
                chosen ? removeFromDay(course, date, place.id) : addToDay(course, date, place.id),
              )
            }
          >
            {chosen ? '✓ 이 날 일정에 담음' : `+ ${formatDay(date)} 일정에 담기`}
          </button>
        )}
      </div>
      <Disclosure
        label={`📝 메모${memoCount ? ` ${memoCount}` : ''}`}
        name={`${place.name} 메모`}
        open={memoCount > 0}
      >
        <NotesPanel store={store} scope={place.id} name={`${place.name} 메모 목록`} />
      </Disclosure>
      <Disclosure label={review ? '★ 내 별점 고치기' : '★ 내 별점·한 줄 후기'}>
        <ReviewForm store={store} scope={place.id} />
      </Disclosure>
      {(place.note || place.sources.length > 0 || place.checked) && (
        <Disclosure label="ℹ️ 참고·출처">
          {place.note && <p className="place__note">{place.note}</p>}
          {place.sources.length > 0 && (
            <div className="pd__links">
              {place.sources.map((s) => (
                <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
                  {s.label}
                </a>
              ))}
            </div>
          )}
          {place.checked && <p className="place__checked">{place.checked} 확인</p>}
        </Disclosure>
      )}
      <PlaceMap name={focus?.title ?? place.name} query={focus?.map ?? place.map} />
      {stop?.options?.length ? (
        <section className="trip-options" aria-label="갈아탈 옵션">
          <Options
            day={{ date, title: '', plan: [stop] }}
            stop={stop}
            focusId={focus?.id ?? null}
            onFocus={setFocus}
            onJump={() => undefined}
          />
        </section>
      ) : null}
      {mine && (
        <button
          type="button"
          className="place__delete"
          aria-label={`${place.name} 삭제`}
          onClick={() => void store.remove(place.id.slice(2))}
        >
          내 장소 삭제
        </button>
      )}
    </article>
  );
}

/** A fixed thing of the day (flight, train, the inn): what it is, the map, swap options. */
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
 * A booked stop as a ticket (사용자 2026-12-15 "UI가 이게 뭐야"): when → when with the trip time,
 * the seat big, then the day-of steps as a list and the links as buttons. No paragraph to read.
 */
function Ticket({ booking }: { booking: TripBooking }) {
  const [from, to] = ends(booking.title);
  const [copied, setCopied] = useState(false);
  return (
    <>
      <section className="ticket" aria-label="예약한 표">
        <p className="ticket__top">
          <span className="tag tag--green">✓ 예약 완료</span>
          {booking.number && (
            <button
              type="button"
              className="ticket__no"
              onClick={() =>
                void navigator.clipboard?.writeText(booking.number!).then(
                  () => setCopied(true),
                  () => setCopied(false),
                )
              }
            >
              {copied ? '복사했어요' : `예약번호 ${booking.number}`}
            </button>
          )}
        </p>
        {booking.fromTime && booking.toTime && (
          <div className="ticket__route">
            <p>
              <b>{booking.fromTime}</b>
              <small>{from}</small>
            </p>
            <span className="ticket__dur">{between(booking.fromTime, booking.toTime)}</span>
            <p>
              <b>{booking.toTime}</b>
              <small>{to}</small>
            </p>
          </div>
        )}
        {booking.fromTime && !booking.toTime && (
          <div className="ticket__route">
            <p>
              <b>{booking.fromTime}</b>
              <small>{booking.kind === 'tour' ? '집합' : '시작'}</small>
            </p>
          </div>
        )}
        {booking.seat && <p className="ticket__seat">{booking.seat}</p>}
        {booking.detail && <p className="ticket__detail">{booking.detail}</p>}
      </section>
      {booking.steps?.length ? (
        <section className="ticket-steps" aria-label="당일 순서">
          <h4 className="ticket-steps__title">당일 순서</h4>
          <ol>
            {booking.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </section>
      ) : null}
      {booking.links?.length ? (
        <div className="ticket-links">
          {booking.links.map((l) => (
            <a
              key={l.url}
              className="tool-chip"
              href={l.url}
              target="_blank"
              rel="noreferrer noopener"
            >
              {l.label}
            </a>
          ))}
        </div>
      ) : null}
    </>
  );
}

export function AnchorDetail({
  item,
  day,
  titleId,
  booking,
}: {
  item: PlanItem;
  day: Day;
  titleId?: string | undefined;
  /** The booking this stop is, if any: shown as a ticket. */
  booking?: TripBooking | undefined;
}) {
  const [focus, setFocus] = useState<SwapOption | null>(null);
  const query = focus?.map ?? item.map;
  return (
    <article className="pd" aria-label={item.title}>
      <div className="pd__head">
        <div>
          <h3 className="pd__name" id={titleId}>
            {item.kind ? `${KIND_ICON[item.kind]} ` : ''}
            {item.title}
          </h3>
          <div className="pd__tags">
            {item.time && !booking && <span className="tag">{item.time}</span>}
            {item.fixed && !booking && <span className="tag tag--green">확정</span>}
          </div>
        </div>
      </div>
      {booking &&
        (!booking.fromTime || item.time === booking.fromTime ? (
          <Ticket booking={booking} />
        ) : (
          <p className="stop-included">
            <span className="tag tag--green">✓ 예약 완료</span> {booking.title}에 들어 있어요
          </p>
        ))}
      {item.facts?.length ? (
        <section className="stop-facts" aria-label="알아 둘 것">
          <h4 className="ticket-steps__title">알아 둘 것</h4>
          <dl>
            {item.facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.text}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      {item.links?.length || item.blog ? (
        <div className="ticket-links">
          {item.links?.map((l) => (
            <a
              key={l.url}
              className="tool-chip"
              href={l.url}
              target="_blank"
              rel="noreferrer noopener"
            >
              {l.label}
            </a>
          ))}
          {item.blog && (
            <a
              className="tool-chip"
              href={blogUrl(item.blog)}
              target="_blank"
              rel="noreferrer noopener"
            >
              블로그 후기
            </a>
          )}
        </div>
      ) : null}
      {item.note && <p className="pd__blurb">{item.note}</p>}
      {query && <PlaceMap name={focus?.title ?? item.mapLabel ?? item.title} query={query} />}
      {item.options?.length ? (
        <section className="trip-options" aria-label="갈아탈 옵션">
          <Options
            day={day}
            stop={item}
            focusId={focus?.id ?? null}
            onFocus={setFocus}
            onJump={() => undefined}
          />
        </section>
      ) : null}
    </article>
  );
}

/**
 * Where details open: on the Fold opened, a panel to the right of the list (always filled);
 * folded, a bottom sheet over the list that the back button closes.
 */
export function DetailHost({
  open,
  onClose,
  render,
}: {
  open: boolean;
  onClose: () => void;
  render: (titleId?: string) => ReactNode;
}) {
  const wide = useWide();
  if (wide)
    return (
      <aside className="trip-side" aria-label="자세히 보기">
        {open ? render() : <p className="trip-empty">왼쪽에서 하나 고르면 여기 자세히 나와요.</p>}
      </aside>
    );
  return (
    <BottomSheet open={open} onClose={onClose}>
      {(titleId) => (
        <div className="trip-sheet">
          {render(titleId)}
          <button type="button" className="trip-sheet__close" onClick={onClose}>
            닫기
          </button>
        </div>
      )}
    </BottomSheet>
  );
}

const CATEGORY_ICON: Record<PlaceCategory, string> = {
  sight: '🏯',
  view: '🌇',
  indoor: '🏛️',
  activity: '🧗',
  food: '🍜',
  cafe: '☕',
  shop: '🛍️',
  onsen: '♨️',
};

/**
 * One candidate as a single line: icon, name, that day's status and the one fact that matters
 * (hours · stay). Tapping opens the full detail; ♡ picks without opening.
 */
export function PlaceRow({
  place,
  date,
  store,
  budgets,
  active,
  onOpen,
  meta: metaOverride,
  days,
}: {
  place: Place;
  date: string;
  /** The whole trip's dates: the row says which of them it is closed, no day picker needed. */
  days?: readonly string[] | undefined;
  store: TripStore;
  budgets: DayBudget[];
  active: boolean;
  onOpen: () => void;
  /** Replaces the hours line, e.g. "걸어서 8분 · 지금 영업 중" in 근처. */
  meta?: string;
}) {
  const status = placeStatus(place, date);
  const off = days ? closedText(place, days) : '';
  const review = store.entries.find((e) => e.kind === 'review' && e.scope === place.id);
  const note = pickNoteOf(place, store, budgets);
  const meta = [
    place.hours ? place.hours : '영업시간 확인 전',
    place.stay ? `약 ${place.stay}분` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <div
      className={`cand ${active ? 'is-active' : ''} ${(days ? off === '여행 내내 휴관' : status.kind === 'closed') ? 'is-closed' : ''}`}
    >
      <button
        type="button"
        className="cand__open"
        aria-label={`${place.name} 자세히 보기`}
        aria-expanded={active}
        onClick={onOpen}
      >
        {place.photo ? (
          <img
            className="cand__icon cand__thumb"
            src={place.photo.src}
            width={44}
            height={44}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="cand__icon" aria-hidden>
            {place.id.startsWith('u:') ? '📌' : CATEGORY_ICON[place.category]}
          </span>
        )}
        <span className="cand__text">
          <span className="cand__name">
            {place.name}
            {days ? (
              off && (
                <span className={`tag ${off === '여행 내내 휴관' ? 'tag--red' : 'tag--warn'}`}>
                  {off}
                </span>
              )
            ) : (
              <>
                {status.kind === 'closed' && <span className="tag tag--red">휴관</span>}
                {status.kind === 'check' && <span className="tag tag--warn">확인</span>}
              </>
            )}
            {place.walk === 'much' && <span className="tag tag--warn">많이 걸어요</span>}
            {place.youtube && <span className="tag tag--yt">▶ 유튜브픽</span>}
            {review && <span className="cand__star">★{review.rating}</span>}
          </span>
          <span className={`cand__meta ${note && !note.ok ? 'is-warn' : ''}`}>
            {metaOverride ?? (note ? note.text : meta)}
          </span>
        </span>
      </button>
      <PickButton place={place} store={store} budgets={budgets} />
    </div>
  );
}

/** 유튜브픽 (#564): what the YouTuber said there, and the moment in the video. */
function YoutubeNote({ pick }: { pick: YoutubePick }) {
  const mm = Math.floor(pick.at / 60);
  const ss = String(pick.at % 60).padStart(2, '0');
  return (
    <section className="pd__yt" aria-label="유튜브픽 후기">
      <p className="pd__yt-head">
        <b>▶ 유튜브픽</b> {pick.channel} 후기
      </p>
      {pick.missed && <p className="pd__yt-missed">{pick.missed}</p>}
      <ul>
        {pick.said.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <a className="pd__yt-link" href={youtubeUrl(pick)} target="_blank" rel="noreferrer noopener">
        영상에서 보기 {mm}:{ss}
      </a>
    </section>
  );
}
