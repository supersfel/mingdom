import { m } from 'motion/react';
import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  SITUATIONS,
  addToDay,
  areaLabel,
  autoCourse,
  autoPlace,
  dayBudgets,
  dayShareText,
  nowIndex,
  groupPlaces,
  picksOf,
  pickPlace,
  setTheme,
  timeText,
  themeOf,
  unpickPlace,
  unplaced,
  courseWarnings,
  dayTimeline,
  fillersFor,
  mealIdeas,
  freeGaps,
  toMinutes,
  recommendedPlaces,
  togglePick,
  moveToDay,
  moveToIndex,
  removeFromDay,
  TAG_LABEL,
  TRIPS,
  defaultStop,
  formatDay,
  mapEmbedUrl,
  mapUrl,
  optionsFor,
  placeStatus,
  reviewUrl,
  routeUrl,
  sortTrips,
  toLocalDate,
  tripRange,
  tripStatus,
  type DayBudget,
  type PackItem,
  type Day,
  type Place,
  type PlaceArea,
  type PlanItem,
  type Status,
  type SwapOption,
  type Tag,
  type Trip,
  type TimelineEntry,
} from '@mingdom/trips';
import type { ScreenProps } from './screens.tsx';
import { useWide } from './tickets.tsx';
import { retryAfterDeploy } from './reload-on-stale.ts';
import { showTripAddress, tripFromAddress, type TripViewName } from './trip-address.ts';
import { CourseList } from './trips-course-item.tsx';
import { useTripStore, type TripStore } from './trip-store.ts';
import { AddPlaceForm, NotesPanel, ReviewForm } from './trips-notes.tsx';
import { PackingList } from './trips-packing.tsx';
import { DayWeatherLine } from './trips-weather.tsx';
import { SpendView } from './trips-spend.tsx';
import { PhraseCards } from './trips-phrases.tsx';
import { MealPicks } from './trips-meal.tsx';
import { ShareDayButton } from './trips-share.tsx';
import { Card, ScreenHeader, itemVariants, listVariants } from './ui.tsx';

const minutesNow = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

const KIND_ICON: Record<NonNullable<PlanItem['kind']>, string> = {
  flight: '✈️',
  train: '🚆',
  bus: '🚌',
  stay: '♨️',
  food: '🍱',
  sight: '📍',
};

function statusText(status: Status): string {
  if (status.kind === 'before') return `D-${status.daysLeft}`;
  if (status.kind === 'during') return `여행 ${status.dayIndex + 1}일째`;
  return '다녀왔어요';
}

/**
 * The "여행" project, opened from the projects tab. The trips inside it are its sub-projects.
 * Trips live in @mingdom/trips (code, not GitHub), so they show even mid-refresh.
 */
export function TripsScreen({
  data,
  loading,
  refresh,
  onExit,
}: Pick<ScreenProps, 'data' | 'loading' | 'refresh'> & { onExit: () => void }) {
  return (
    <TripsView
      trips={TRIPS}
      today={toLocalDate(new Date())}
      header={
        <>
          <m.button
            type="button"
            className="pill-button"
            aria-label="프로젝트로 돌아가기"
            whileTap={{ scale: 0.94 }}
            onClick={onExit}
          >
            ← 프로젝트
          </m.button>
          <ScreenHeader
            eyebrow="일정 & 여행"
            title="여행"
            fetchedAt={data.fetchedAt}
            loading={loading}
            onRefresh={refresh}
          />
        </>
      }
    />
  );
}

export function TripsView({
  trips,
  today,
  header,
}: {
  trips: readonly Trip[];
  today: string;
  header: ReactNode;
}) {
  const sorted = useMemo(() => sortTrips(trips, today), [trips, today]);
  const [openId, setOpenId] = useState<string | null>(
    () => tripFromAddress(window.location.hash)?.id ?? null,
  );
  // A link that only changes the address (notification, home card) opens or closes the trip (#370).
  useEffect(() => {
    const follow = () => {
      if (!window.location.hash.startsWith('#projects/travel')) return;
      setOpenId(tripFromAddress(window.location.hash)?.id ?? null);
    };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);
  const open = sorted.find((t) => t.id === openId);
  const back = () => {
    setOpenId(null);
    showTripAddress(null);
  };

  if (open) return <TripDetail trip={open} today={today} onBack={back} />;

  return (
    <>
      {header}
      <m.div className="stack stack--cards" variants={listVariants} initial="hidden" animate="show">
        {sorted.map((trip) => {
          const status = tripStatus(today, trip.days);
          return (
            <Card
              key={trip.id}
              className={`trip-card ${status.kind === 'after' ? 'is-past' : ''}`}
              label={`${trip.title} 열기`}
              onClick={() => setOpenId(trip.id)}
            >
              <div className="trip-card__head">
                <span className="trip-card__emoji" aria-hidden>
                  {trip.emoji}
                </span>
                <div className="trip-card__text">
                  <p className="trip-card__title">{trip.title}</p>
                  <p className="trip-card__sub">{trip.subtitle}</p>
                </div>
              </div>
              <p className="trip-card__status">{statusText(status)}</p>
              <p className="trip-card__dates">{tripRange(trip.days)}</p>
            </Card>
          );
        })}
      </m.div>
    </>
  );
}

function TripDetail({ trip, today, onBack }: { trip: Trip; today: string; onBack: () => void }) {
  const status = tripStatus(today, trip.days);
  // A refreshed page comes back to the same view and day (#347).
  const [spot] = useState(() => {
    const at = tripFromAddress(window.location.hash);
    return at?.id === trip.id ? at : null;
  });
  const [dayIndex, setDayIndex] = useState(() =>
    spot?.day !== null && spot?.day !== undefined && spot.day < trip.days.length
      ? spot.day
      : status.kind === 'during'
        ? status.dayIndex
        : 0,
  );
  const [view, setView] = useState<TripViewName>(spot?.view ?? 'plan');
  useEffect(() => showTripAddress({ id: trip.id, view, day: dayIndex }), [trip.id, view, dayIndex]);
  useEffect(() => {
    const follow = () => {
      const at = tripFromAddress(window.location.hash);
      if (at?.id !== trip.id) return;
      setView(at.view);
      if (at.day !== null && at.day < trip.days.length) setDayIndex(at.day);
    };
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, [trip.id, trip.days.length]);
  const store = useTripStore(trip.id);
  const budgets = useMemo(() => dayBudgets(trip.days), [trip.days]);
  const day = trip.days[dayIndex] ?? trip.days[0];
  if (!day) return null;

  return (
    <div className="trip">
      <header className="trip__top">
        <m.button
          type="button"
          className="pill-button"
          aria-label="여행 목록"
          whileTap={{ scale: 0.94 }}
          onClick={onBack}
        >
          ← 목록
        </m.button>
        <p className="eyebrow">{tripRange(trip.days)}</p>
        <h1>{trip.title}</h1>
        <p className="trip__status">{statusText(status)}</p>
      </header>

      <div className="trip-views" role="tablist" aria-label="보기">
        {(['plan', 'places', 'notes', 'spend'] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            className={`trip-view ${view === v ? 'is-active' : ''}`}
            onClick={() => setView(v)}
          >
            {VIEW_LABEL[v]}
          </button>
        ))}
      </div>

      {view !== 'notes' && (
        <div className="trip-days" role="tablist" aria-label="여행 날짜">
          {trip.days.map((d, i) => {
            const isToday = status.kind === 'during' && status.dayIndex === i;
            return (
              <m.button
                key={d.date}
                type="button"
                role="tab"
                aria-selected={i === dayIndex}
                className={`trip-day ${i === dayIndex ? 'is-active' : ''}`}
                whileTap={{ scale: 0.94 }}
                onClick={() => setDayIndex(i)}
              >
                <span className="trip-day__num">{i + 1}일</span>
                <span className="trip-day__date">
                  {formatDay(d.date).replace(/^\d+월 /, '')}
                  {isToday ? ' · 오늘' : ''}
                </span>
              </m.button>
            );
          })}
        </div>
      )}

      {view === 'plan' ? (
        <ScheduleView
          key={day.date}
          day={day}
          index={dayIndex}
          store={store}
          budgets={budgets}
          days={trip.days}
          today={today}
          tripTitle={trip.title}
        />
      ) : view === 'places' ? (
        <Candidates date={day.date} store={store} budgets={budgets} />
      ) : view === 'spend' ? (
        <SpendView date={day.date} store={store} />
      ) : (
        <TripNotes
          store={store}
          days={trip.days}
          packing={trip.packing ?? []}
          started={status.kind !== 'before'}
        />
      )}

      <p className="trip__foot">
        {view === 'plan'
          ? '시각은 예상이에요(머무는 시간은 대략). 고른 곳·메모는 서버에 저장돼 폰·노트북 어디서든 같아요.'
          : view === 'places'
            ? '♡를 누르면 일정에 알아서 들어가요. 시간·휴관일은 출처 페이지 기준이라 가기 전 한 번 더 확인하세요.'
            : view === 'spend'
              ? '원화는 유럽중앙은행 하루 기준 환율로 어림한 값이라 카드 청구액과 조금 달라요. 나만 볼 수 있어요.'
              : '메모와 링크는 서버에 저장돼요. 나만 볼 수 있어요.'}
      </p>
    </div>
  );
}

/** One day: the timetable on the left; the picked time's map and swap options on the right. */
function DayView({ day, index }: { day: Day; index: number }) {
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

function PlaceMap({ name, query }: { name: string; query: string }) {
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

function Options({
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

const AREAS: { id: PlaceArea | null; label: string }[] = [
  { id: null, label: '전체' },
  { id: 'nagoya', label: '나고야' },
  { id: 'shirakawa', label: '시라카와고' },
  { id: 'gero', label: '게로' },
];

/** Course candidates with hours and whether each is open on the chosen day. */
function Candidates({
  date,
  store,
  budgets,
}: {
  date: string;
  store: TripStore;
  budgets: DayBudget[];
}) {
  const [area, setArea] = useState<PlaceArea | null>(null);
  const [onlyPicked, setOnlyPicked] = useState(false);
  const [view, setView] = useState<'list' | 'map'>('list');
  const [pinned, setPinned] = useState<string | null>(null);
  const picks = picksOf(store.course);
  const places = store.places.filter(
    (p) =>
      (!area || p.area === area || p.id.startsWith('u:')) && (!onlyPicked || picks.includes(p.id)),
  );
  const groups = groupPlaces(places, date);
  return (
    <section className="places" aria-label="후보 장소">
      <div className="trip-chips" role="group" aria-label="지역">
        {AREAS.map((a) => (
          <button
            key={a.label}
            type="button"
            aria-pressed={area === a.id}
            className={`trip-chip ${area === a.id ? 'is-active' : ''}`}
            onClick={() => setArea(a.id)}
          >
            {a.label}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={onlyPicked}
          className={`trip-chip ${onlyPicked ? 'is-active' : ''}`}
          onClick={() => setOnlyPicked(!onlyPicked)}
        >
          ♥ 고른 곳 {picks.length}
        </button>
      </div>
      <div className="segments places__view" role="radiogroup" aria-label="보기">
        {(['list', 'map'] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={view === v}
            className={`segments__item ${view === v ? 'is-active' : ''}`}
            onClick={() => setView(v)}
          >
            {view === v && <m.span layoutId="places-view-pill" className="segments__pill" />}
            <span className="segments__text">{v === 'list' ? '☰ 목록' : '🗺️ 지도'}</span>
          </button>
        ))}
      </div>
      {view === 'map' ? (
        <PinsView
          places={places}
          picks={picks}
          selected={pinned}
          onSelect={setPinned}
          date={date}
          store={store}
          budgets={budgets}
        />
      ) : (
        <>
          <div className="places__bar">
            <p className="places__count">
              {places.length}곳 · {formatDay(date)} 기준
            </p>
            <AddPlaceForm store={store} date={date} />
          </div>
          {onlyPicked && !places.length && (
            <p className="trip-empty">아직 고른 곳이 없어요. ♡ 고르기를 눌러 보세요.</p>
          )}
          {groups.map((g) => (
            <section key={g.key} className="places__group" aria-label={g.label}>
              <h2 className="places__group-title">
                {g.label} <span>{g.places.length}</span>
              </h2>
              <ul className="places__list">
                {g.places.map((p) => (
                  <li key={p.id}>
                    <PlaceCard place={p} date={date} store={store} budgets={budgets} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </section>
  );
}

const TripMap = lazy(() => retryAfterDeploy(() => import('./trip-map.tsx')));

/** The 지도 view: every candidate as a pin; tapping one shows its card under the map (#163). */
function PinsView({
  places,
  picks,
  selected,
  onSelect,
  date,
  store,
  budgets,
}: {
  places: Place[];
  picks: string[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  date: string;
  store: TripStore;
  budgets: DayBudget[];
}) {
  const place = places.find((p) => p.id === selected);
  const missing = places.filter((p) => !p.coord).length;
  return (
    <div className="trip-pins">
      <Suspense
        fallback={<div className="trip-pins__map trip-pins__loading">지도 불러오는 중…</div>}
      >
        <TripMap places={places} picks={picks} selected={selected} onSelect={onSelect} />
      </Suspense>
      <p className="places__count">
        핀 {places.length - missing}곳 · ♥ 고른 곳은 빨간 테두리
        {missing > 0 && ` · ${missing}곳은 좌표 확인 전이라 목록에만 있어요`}
      </p>
      {place ? (
        <PlaceCard place={place} date={date} store={store} budgets={budgets} />
      ) : (
        <p className="trip-empty">핀을 누르면 그 장소 정보가 여기 나와요.</p>
      )}
    </div>
  );
}

function PlaceCard({
  place,
  date,
  store,
  budgets,
}: {
  place: Place;
  date: string;
  store: TripStore;
  budgets: DayBudget[];
}) {
  const { course, setCourse: onChange } = store;
  const [memoOpen, setMemoOpen] = useState<string | null>(null);
  const chosen = course[date]?.includes(place.id) ?? false;
  const picked = picksOf(course).includes(place.id);
  const placedOn = Object.keys(course).find(
    (k) => /^\d{4}-/.test(k) && course[k]?.includes(place.id),
  );
  const pickNote = !picked
    ? null
    : placedOn
      ? `${formatDay(placedOn)} 일정에 넣었어요`
      : (unplaced(course, budgets, store.places).find((u) => u.id === place.id)?.why ?? null);
  const mine = place.id.startsWith('u:');
  const [more, setMore] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const noteCount = store.entries.filter(
    (e) => e.scope === place.id && (e.kind === 'note' || e.kind === 'link'),
  ).length;
  const review = store.entries.find((e) => e.kind === 'review' && e.scope === place.id);
  const status = placeStatus(place, date);
  return (
    <article className={`place place--${status.kind}`} aria-label={place.name}>
      <header className="place__head">
        <div className="place__title">
          <h3>{place.name}</h3>
          {status.kind === 'closed' && (
            <span className="place__badge place__badge--closed">이날 휴관</span>
          )}
          {status.kind === 'check' && (
            <span className="place__badge place__badge--check">확인 필요</span>
          )}
        </div>
        <button
          type="button"
          className={`place__pick ${picked ? 'is-picked' : ''}`}
          aria-pressed={picked}
          aria-label={`${place.name} ${picked ? '고르기 취소' : '고르기'}`}
          onClick={() =>
            onChange(
              picked
                ? unpickPlace(course, place.id)
                : pickPlace(course, place, budgets, store.places).course,
            )
          }
        >
          {picked ? '♥' : '♡'}
          <span>{picked ? '골랐어요' : '고르기'}</span>
        </button>
      </header>
      {pickNote && (
        <p className={`place__pick-note ${placedOn ? '' : 'is-warn'}`} role="status">
          {pickNote}
        </p>
      )}
      {review && (
        <p className="place__review">
          내 별점 ★{review.rating}
          {review.body ? ` · ${review.body}` : ''}
        </p>
      )}
      <PlacePhoto place={place} />
      <p className="place__blurb">{place.blurb}</p>
      {status.kind !== 'open' && <p className="place__why">{status.why}</p>}
      <dl className="place__facts">
        <dt>시간</dt>
        <dd>{place.hours ?? '아직 확인 못 함'}</dd>
        {place.price && (
          <>
            <dt>요금</dt>
            <dd>{place.price}</dd>
          </>
        )}
        <PlaceTrip place={place} />
      </dl>
      <div className="place__links">
        <a href={mapUrl(place.map)} target="_blank" rel="noreferrer">
          📍 구글맵
        </a>
        <a href={reviewUrl(place)} target="_blank" rel="noreferrer">
          후기 보기
        </a>
        <button
          type="button"
          className="place__more"
          aria-expanded={more}
          aria-label={`${place.name} 자세히`}
          onClick={() => setMore(!more)}
        >
          {more ? '접기 ▴' : '자세히 ▾'}
        </button>
      </div>
      {more && (
        <div className="place__details">
          {place.note && <p className="place__note">{place.note}</p>}
          {place.sources.length > 0 && (
            <div className="place__links">
              {place.sources.map((s) => (
                <a key={s.url} href={s.url} target="_blank" rel="noreferrer">
                  {s.label}
                </a>
              ))}
            </div>
          )}
          {place.checked && <p className="place__checked">{place.checked} 확인</p>}
          <ReviewForm store={store} scope={place.id} />
          <button
            type="button"
            className={`place__add ${chosen ? 'is-chosen' : ''}`}
            aria-label={`${place.name} ${chosen ? '일정에서 빼기' : '일정에 담기'}`}
            onClick={() =>
              onChange(
                chosen ? removeFromDay(course, date, place.id) : addToDay(course, date, place.id),
              )
            }
          >
            {chosen ? '✓ 이 날 일정에 담음' : '+ 지금 보는 날 일정에 담기'}
          </button>
          <button
            type="button"
            className="place__notes-toggle"
            aria-expanded={notesOpen}
            aria-label={`${place.name} 메모`}
            onClick={() => setNotesOpen(!notesOpen)}
          >
            📝 메모{noteCount > 0 ? ` ${noteCount}` : ''}
          </button>
          {notesOpen && (
            <NotesPanel store={store} scope={place.id} name={`${place.name} 메모 목록`} />
          )}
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
        </div>
      )}
    </article>
  );
}

const VIEW_LABEL = { plan: '일정', places: '후보', notes: '메모', spend: '지출' } as const;

/** A free-licensed photo with the credit its license asks for (nothing when there is none). */
/** "가는 법" (sourced, #176) and the estimated stay, as rows of a place's facts list. */
function PlaceTrip({ place }: { place: Place }) {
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

function PlacePhoto({ place }: { place: Place }) {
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

/** Everything about one row of the day: photo, facts, links, my review, the map and swap options. */
function StopDetail({
  day,
  store,
  place,
  item,
}: {
  day: Day;
  store: TripStore;
  place?: Place | undefined;
  item?: PlanItem | undefined;
}) {
  const [focus, setFocus] = useState<SwapOption | null>(null);
  // The first plan's idea for this place (or the fixed thing itself) may carry swap options.
  const stop = item ?? day.plan.find((p) => place && p.place === place.id);
  const name = place?.name ?? item?.title ?? '';
  const query = focus?.map ?? place?.map ?? item?.map;
  const review = place && store.entries.find((e) => e.kind === 'review' && e.scope === place.id);
  const status = place ? placeStatus(place, day.date) : null;
  return (
    <div className="stop-detail">
      {place && <PlacePhoto place={place} />}
      <h3 className="stop-detail__name">{name}</h3>
      {place && <p className="place__blurb">{place.blurb}</p>}
      {item?.note && <p className="place__blurb">{item.note}</p>}
      {status && status.kind !== 'open' && <p className="place__why">{status.why}</p>}
      {place && (
        <dl className="place__facts">
          <dt>시간</dt>
          <dd>{place.hours ?? '아직 확인 못 함'}</dd>
          {place.price && (
            <>
              <dt>요금</dt>
              <dd>{place.price}</dd>
            </>
          )}
          <PlaceTrip place={place} />
        </dl>
      )}
      {place?.note && <p className="place__note">{place.note}</p>}
      {review && (
        <p className="place__review">
          내 별점 ★{review.rating}
          {review.body ? ` · ${review.body}` : ''}
        </p>
      )}
      {place && (
        <div className="place__links">
          <a href={reviewUrl(place)} target="_blank" rel="noreferrer">
            후기 보기
          </a>
          {place.sources.map((src) => (
            <a key={src.url} href={src.url} target="_blank" rel="noreferrer">
              {src.label}
            </a>
          ))}
        </div>
      )}
      {query && <PlaceMap name={focus?.title ?? name} query={query} />}
      {stop?.options?.length ? (
        <section className="trip-options" aria-label="갈아탈 옵션">
          <Options
            day={day}
            stop={stop}
            focusId={focus?.id ?? null}
            onFocus={setFocus}
            onJump={() => undefined}
          />
        </section>
      ) : null}
    </div>
  );
}

/** One day as a single timetable: fixed things (flights, trains, the inn) and my picked places. */
function ScheduleView({
  day,
  index,
  store,
  budgets,
  days,
  today,
  tripTitle,
}: {
  day: Day;
  index: number;
  store: TripStore;
  budgets: DayBudget[];
  days: Day[];
  today: string;
  tripTitle: string;
}) {
  const { course, setCourse: onChange } = store;
  const date = day.date;
  const [memoOpen, setMemoOpen] = useState<string | null>(null);
  const [ideasOpen, setIdeasOpen] = useState(false);
  const wide = useWide();
  const [picked, setPicked] = useState<string | null>(null);
  const byId = useMemo(() => new Map(store.places.map((p) => [p.id, p])), [store.places]);
  const ids = course[date] ?? [];
  const warnings = courseWarnings(course, store.places, date);
  const left = unplaced(course, budgets, store.places);
  const timeline = dayTimeline(day, ids, store.places);
  // While travelling, today's row that is on now (or next) gets a badge, updated each minute (#390).
  const [clock, setClock] = useState(minutesNow);
  useEffect(() => {
    if (date !== today) return;
    setClock(minutesNow());
    const timer = setInterval(() => setClock(minutesNow()), 60_000);
    return () => clearInterval(timer);
  }, [date, today]);
  const now = date === today ? nowIndex(timeline, store.places, clock) : null;
  const theme = themeOf(course, date, day.area);
  const order = timeline.flatMap((e) => (e.kind === 'place' ? [e.row.id] : []));
  const ideas = recommendedPlaces(day).filter((id) => byId.has(id) && !ids.includes(id));
  const travelDay = (day.minutes ?? 600) === 0;

  const fillIdeas = () => {
    let next = course;
    for (const id of ideas) {
      next = addToDay(next, date, id);
      if (!picksOf(next).includes(id)) next = togglePick(next, id);
    }
    onChange(next);
  };

  const placeRow = (id: string, n: number, handle: ReactNode) => {
    const place = byId.get(id);
    const entry = timeline.find((e) => e.kind === 'place' && e.row.id === id);
    const row = entry?.kind === 'place' ? entry.row : undefined;
    if (!place) return null;
    const before = entry ? timeline.slice(0, timeline.indexOf(entry)).reverse() : [];
    const prevEntry = before.find((e) => e.kind === 'place');
    const prev = prevEntry?.kind === 'place' ? byId.get(prevEntry.row.id) : undefined;
    const memos = store.entries.filter(
      (e) => e.scope === id && (e.kind === 'note' || e.kind === 'link'),
    );
    const open = memoOpen === id;
    const at = order.indexOf(id);
    return (
      <>
        {row?.travel && prev ? (
          <a
            className="course-item__travel course-item__travel--link"
            href={routeUrl([prev, place])}
            target="_blank"
            rel="noreferrer"
            aria-label={`${prev.name} → ${place.name} 대중교통 길찾기, 약 ${row.travel}분`}
          >
            <span>🚇 이동 약 {row.travel}분 (예상) · 대중교통 길찾기 ›</span>
            {place.access && <small>{place.access.text}</small>}
          </a>
        ) : row?.travel ? (
          <span className="course-item__travel">🚇 이동 약 {row.travel}분 (예상)</span>
        ) : null}
        {handle}
        <span className="course-item__time-col">
          {row ? timeText(row.start) : ''}
          <small>{row ? `~${timeText(row.end)}` : ''}</small>
        </span>
        {place.photo && (
          <img
            className="course-item__thumb"
            src={place.photo.src}
            width={56}
            height={56}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
          />
        )}
        <div className="course-item__body">
          {openButton(
            id,
            place.name,
            <strong>
              <span className="course-item__num" aria-hidden="true">
                {n}
              </span>{' '}
              {place.name}{' '}
              <span className="course-item__chev" aria-hidden="true">
                ›
              </span>
            </strong>,
          )}
          {nowBadge(id)}
          {row?.warn && <span className="course-item__warn">{row.warn}</span>}
          <span>{place.hours ?? '영업시간 아직 확인 못 함'}</span>
          {memos[0] && !open && (
            <span className="course-item__memo">
              📝 {memos[0].body || memos[0].title || memos[0].url}
            </span>
          )}
          <span className="course-item__links">
            <a href={mapUrl(place.map)} target="_blank" rel="noreferrer">
              📍 구글맵
            </a>
            <button
              type="button"
              className="course-item__memo-btn"
              aria-expanded={open}
              aria-label={`${place.name} 메모${memos.length ? ` ${memos.length}개` : ''}`}
              onClick={() => setMemoOpen(open ? null : id)}
            >
              📝 메모{memos.length ? ` ${memos.length}` : ''}
            </button>
          </span>
          {open && <NotesPanel store={store} scope={id} name={`${place.name} 메모 작성`} />}
        </div>
        {selected === id && (
          <div className="course-item__btns">
            <button
              type="button"
              aria-label={`${place.name} 위로`}
              disabled={at === 0}
              onClick={() => onChange(moveToIndex(course, date, id, ids.indexOf(order[at - 1]!)))}
            >
              ↑
            </button>
            <button
              type="button"
              aria-label={`${place.name} 아래로`}
              disabled={at === order.length - 1}
              onClick={() => onChange(moveToIndex(course, date, id, ids.indexOf(order[at + 1]!)))}
            >
              ↓
            </button>
            <select
              aria-label={`${place.name} 다른 날로`}
              value=""
              onChange={(e) => {
                if (e.target.value) onChange(moveToDay(course, date, e.target.value, id));
              }}
            >
              <option value="">다른 날로</option>
              {days
                .filter((d) => d.date !== date && (d.minutes ?? 600) > 0)
                .map((d) => (
                  <option key={d.date} value={d.date}>
                    {formatDay(d.date)}
                  </option>
                ))}
            </select>
            <button
              type="button"
              aria-label={`${place.name} 빼기`}
              onClick={() => onChange(removeFromDay(course, date, id))}
            >
              ✕
            </button>
          </div>
        )}
        {inline(id)}
      </>
    );
  };

  const keyOf = (e: (typeof timeline)[number]) =>
    e.kind === 'anchor' ? `a:${e.item.time}:${e.item.title}` : e.row.id;
  const nowEntry = now ? timeline[now.index] : undefined;
  const nowKey = nowEntry ? keyOf(nowEntry) : null;
  const nowBadge = (key: string) =>
    now && key === nowKey ? <span className="trip-badge trip-now">{now.label}</span> : null;
  /** `meal:<id>` is a restaurant card opened under a lunch or dinner. */
  const mealOpen = (key: string) => (key.startsWith('meal:') ? byId.get(key.slice(5)) : undefined);
  const fallback =
    timeline.find((e) => e.kind === 'place') ??
    timeline.find((e) => e.kind === 'anchor' && e.item.map);
  // Wide (Fold open): something is always shown on the right. Folded: only what was tapped.
  const selected =
    picked && (timeline.some((e) => keyOf(e) === picked) || mealOpen(picked))
      ? picked
      : wide && fallback
        ? keyOf(fallback)
        : null;
  const detailOf = (key: string) => {
    // A restaurant opened from the cards under a meal (#401).
    const meal = mealOpen(key);
    if (meal) return <PlaceCard place={meal} date={date} store={store} budgets={budgets} />;
    const e = timeline.find((t) => keyOf(t) === key);
    if (!e) return null;
    return e.kind === 'place' ? (
      <StopDetail day={day} store={store} place={byId.get(e.row.id)} />
    ) : (
      <StopDetail day={day} store={store} item={e.item} />
    );
  };
  const openButton = (key: string, label: string, children: ReactNode) => (
    <button
      type="button"
      className="course-item__open"
      aria-expanded={selected === key}
      aria-label={`${label} 자세히 보기`}
      onClick={() => setPicked(selected === key && !wide ? null : key)}
    >
      {children}
    </button>
  );
  const inline = (key: string) =>
    !wide && selected === key ? <div className="course-item__detail">{detailOf(key)}</div> : null;

  let n = 0;
  const gaps = freeGaps(timeline, 90, toMinutes(day.start ?? '09:30'));
  const items = timeline.flatMap((e, i) => {
    const row =
      e.kind === 'anchor'
        ? { key: `a:${e.item.time}:${e.item.title}` }
        : { key: e.row.id, dragId: e.row.id };
    return gaps.some((g) => g.after === i) ? [row, { key: `gap:${i}` }] : [row];
  });
  const fillGap = (after: number, id: string) => {
    // Put it right after the rows before the gap, so it lands in that free time.
    const before = timeline.slice(0, after + 1).filter((t) => t.kind === 'place').length;
    let next = moveToIndex(addToDay(course, date, id), date, id, before);
    if (!picksOf(next).includes(id)) next = togglePick(next, id);
    onChange(next);
  };
  // Restaurants under a lunch or dinner (#399), until one is picked right after it.
  const mealRow = (e: TimelineEntry) => {
    const at = timeline.indexOf(e);
    if (e.kind !== 'anchor') return null;
    // A restaurant already picked around this meal (±90 min) means the meal is decided.
    const decided = timeline.some(
      (t) =>
        t.kind === 'place' &&
        byId.get(t.row.id)?.category === 'food' &&
        Math.abs(t.row.start - e.time) <= 90,
    );
    if (decided) return null;
    const ideas = mealIdeas(store.places, picksOf(course), theme, date, e.item.title);
    if (!ideas.length) return null;
    const after = timeline.slice(at + 1).find((t) => t.kind === 'place');
    return (
      <MealPicks
        meal={e.item.title}
        ideas={ideas}
        date={date}
        nextStop={after?.kind === 'place' ? byId.get(after.row.id) : undefined}
        onAdd={(id) => fillGap(at, id)}
        open={picked?.startsWith('meal:') ? picked.slice(5) : null}
        onOpen={(id) => setPicked(id ? `meal:${id}` : null)}
        // Fold open shows it in the right panel like every other row.
        detail={
          wide ? null : (p) => <PlaceCard place={p} date={date} store={store} budgets={budgets} />
        }
      />
    );
  };
  const gapRow = (after: number) => {
    const gap = gaps.find((g) => g.after === after);
    if (!gap) return null;
    const length = gap.end - gap.start;
    const ideasForGap = fillersFor(store.places, picksOf(course), theme, date, length);
    return (
      <div className="course-gap">
        <p>
          ⏳ 빈 시간 {timeText(gap.start)}–{timeText(gap.end)} (약{' '}
          {length >= 60 ? `${Math.round(length / 30) / 2}시간` : `${length}분`})
        </p>
        {ideasForGap.length > 0 && (
          <div className="course-gap__ideas">
            {ideasForGap.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-label={`빈 시간에 ${p.name} 넣기`}
                onClick={() => fillGap(after, p.id)}
              >
                + {p.name.split(' (')[0]} · {p.stay ?? 90}분
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={wide ? 'schedule-layout' : 'schedule-layout is-folded'}>
      <section className="places schedule" aria-label="하루 일정">
        <header className="schedule__head">
          <div className="schedule__eyebrow-row">
            <p className="eyebrow">
              {index + 1}일 차 · {formatDay(date)}
            </p>
            <ShareDayButton
              text={() => dayShareText(tripTitle, day, index, timeline, store.places)}
            />
          </div>
          <h2>{day.title}</h2>
          <DayWeatherLine date={date} area={theme} today={today} />
        </header>

        {!travelDay && (
          <div className="trip-chips" role="group" aria-label="이 날 행선지">
            <span className="trip-chips__label" aria-hidden>
              행선지
            </span>
            {(['nagoya', 'shirakawa', 'gero'] as const).map((area) => (
              <button
                key={area}
                type="button"
                aria-pressed={theme === area}
                className={`trip-chip ${theme === area ? 'is-active' : ''}`}
                onClick={() => {
                  let next = setTheme(course, date, area);
                  // Picks that had no day yet may fit now.
                  for (const u of unplaced(next, budgets, store.places)) {
                    const p = byId.get(u.id);
                    if (p) next = autoPlace(next, p, budgets, store.places).course;
                  }
                  onChange(next);
                }}
              >
                {areaLabel(area)}
              </button>
            ))}
          </div>
        )}

        {ideas.length > 0 && (
          <button type="button" className="schedule__fill" onClick={fillIdeas}>
            ✨ 추천대로 채우기 ({ideas.map((id) => byId.get(id)?.name.split(' (')[0]).join(', ')})
          </button>
        )}

        {warnings.length > 0 && (
          <div className="course-warn" role="alert">
            <strong>확인이 필요해요</strong>
            <ul>
              {warnings.map((w) => (
                <li key={w.placeId}>
                  {byId.get(w.placeId)?.name}: {w.text}
                  {w.kind === 'check' ? ' (확인 필요)' : ''}
                </li>
              ))}
            </ul>
          </div>
        )}

        <CourseList
          label="이 날 일정"
          items={items}
          nameOf={(id) => byId.get(id)?.name ?? id}
          onMove={(id, to) => {
            // `to` counts rows on screen; the stored order is the same list of my places.
            const target = order[to];
            onChange(moveToIndex(course, date, id, target ? ids.indexOf(target) : to));
          }}
          renderRow={(item, handle) => {
            if (item.dragId) return placeRow(item.dragId, ++n, handle);
            if (item.key.startsWith('gap:')) return gapRow(Number(item.key.slice(4)));
            const e = timeline.find(
              (t) => t.kind === 'anchor' && `a:${t.item.time}:${t.item.title}` === item.key,
            );
            if (e?.kind !== 'anchor') return null;
            return (
              <>
                <span className="course-item__time-col">{e.item.time}</span>
                <div className="course-item__body">
                  {openButton(
                    item.key,
                    e.item.title,
                    <strong>
                      <span aria-hidden="true">{KIND_ICON[e.item.kind ?? 'sight']}</span>{' '}
                      {e.item.title}{' '}
                      <span className="course-item__chev" aria-hidden="true">
                        ›
                      </span>
                    </strong>,
                  )}
                  {nowBadge(item.key)}
                  {e.item.note && <span>{e.item.note}</span>}
                  {e.item.fixed && <span className="trip-badge trip-fixed">확정</span>}
                </div>
                {mealRow(e)}
                {inline(item.key)}
              </>
            );
          }}
        />

        {!ids.length && !travelDay && (
          <p className="trip-empty">
            아직 고른 곳이 없어요. "후보"에서 ♡를 누르면 시간에 맞춰 알아서 들어가요.
          </p>
        )}

        {left.length > 0 && (
          <section className="course-warn" aria-label="못 넣은 곳">
            <strong>못 넣은 곳</strong>
            <ul>
              {left.map((u) => (
                <li key={u.id}>
                  {byId.get(u.id)?.name}: {u.why}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="schedule__actions">
          {ids.length > 0 && (
            <a
              className="course-route"
              href={routeUrl(ids.map((id) => byId.get(id)).filter((p): p is Place => !!p))}
              target="_blank"
              rel="noreferrer"
            >
              🗺️ 하루 경로 구글맵으로 보기
            </a>
          )}
          {picksOf(course).length > 0 && (
            <button
              type="button"
              className="schedule__redo"
              onClick={() => onChange(autoCourse(course, budgets, store.places).course)}
            >
              ↻ 고른 곳 전체 다시 자동 배치
            </button>
          )}
        </div>

        <NotesPanel
          store={store}
          scope={date}
          name={`${formatDay(date)} 메모`}
          heading={`${formatDay(date)} 메모·링크`}
          compact
        />

        {day.plan.length > 0 && (
          <section className="schedule__ideas">
            <button
              type="button"
              className="schedule__ideas-toggle"
              aria-expanded={ideasOpen}
              onClick={() => setIdeasOpen(!ideasOpen)}
            >
              💡 처음 짠 추천 계획 · 갈아탈 옵션·지도 {ideasOpen ? '접기' : '보기'}
            </button>
            {ideasOpen && <DayView day={day} index={index} />}
          </section>
        )}

        <section className="course-overview" aria-label="전체 일정">
          <h2 className="notes__title">전체 일정</h2>
          <ol className="course-overview__days">
            {days.map((d) => {
              const rows = dayTimeline(d, course[d.date] ?? [], store.places);
              return (
                <li key={d.date}>
                  <p className="course-overview__day">
                    <strong>{formatDay(d.date)}</strong> ·{' '}
                    {(d.minutes ?? 600) === 0 ? '귀국' : areaLabel(themeOf(course, d.date, d.area))}
                  </p>
                  <ul>
                    {rows.map((r) =>
                      r.kind === 'anchor' ? (
                        <li key={`a${r.item.time}${r.item.title}`} className="is-fixed">
                          <span>{r.item.time}</span> {r.item.title}
                        </li>
                      ) : (
                        <li key={r.row.id}>
                          <span>{timeText(r.row.start)}</span> {byId.get(r.row.id)?.name}
                        </li>
                      ),
                    )}
                  </ul>
                </li>
              );
            })}
          </ol>
        </section>
      </section>
      {wide && selected && (
        <aside className="schedule-detail" aria-label="자세히 보기">
          {detailOf(selected)}
        </aside>
      )}
    </div>
  );
}

/** Free notes and links: for the whole trip and for the picked day. */
function TripNotes({
  store,
  days,
  packing,
  started,
}: {
  store: TripStore;
  days: Day[];
  packing: readonly PackItem[];
  /** Once the trip has begun the phrases matter more than packing (#364). */
  started: boolean;
}) {
  const noted = (scope: string) =>
    store.entries.some((e) => e.scope === scope && (e.kind === 'note' || e.kind === 'link'));
  const reviewOf = (id: string) => store.entries.find((e) => e.kind === 'review' && e.scope === id);
  const datedDays = days.filter((d) => noted(d.date));
  const places = store.places.filter((p) => noted(p.id) || reviewOf(p.id));
  return (
    <div className="notes-view">
      {store.status === 'offline' && (
        <p className="trip-empty" role="status">
          지금은 저장소에 연결하지 못했어요. 적은 메모·지출은 이 폰에 두었다가 연결되면 보낼게요.
        </p>
      )}
      {started ? (
        <>
          <PhraseCards />
          <PackingList items={packing} store={store} folded />
        </>
      ) : (
        <>
          <PackingList items={packing} store={store} />
          <PhraseCards />
        </>
      )}
      <NotesPanel store={store} scope="trip" name="여행 전체 메모" heading="여행 전체" />
      {datedDays.length > 0 && <h2 className="notes-view__title">📅 날짜별 메모</h2>}
      {datedDays.map((d) => (
        <NotesPanel
          key={d.date}
          store={store}
          scope={d.date}
          name={`${formatDay(d.date)} 메모`}
          heading={`${formatDay(d.date)} · ${d.title}`}
          compact
        />
      ))}
      {places.length > 0 && <h2 className="notes-view__title">📍 장소 메모·내 후기</h2>}
      {places.map((p) => {
        const review = reviewOf(p.id);
        return (
          <NotesPanel
            key={p.id}
            store={store}
            scope={p.id}
            name={`${p.name} 메모`}
            heading={p.name}
            compact
            extra={
              review && (
                <p className="place__review">
                  내 별점 ★{review.rating}
                  {review.body ? ` · ${review.body}` : ''}
                </p>
              )
            }
          />
        );
      })}
      {!datedDays.length && !places.length && (
        <p className="trip-empty">
          일정의 각 장소(📝 메모)나 날짜 아래에서 남긴 메모, 후보의 별점·후기가 여기 모여요.
        </p>
      )}
    </div>
  );
}
