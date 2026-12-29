import { m } from 'motion/react';
import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  bookedStays,
  addToDay,
  areaLabel,
  dayBudgets,
  dayShareText,
  nowIndex,
  groupPlaces,
  picksOf,
  timeText,
  themeOf,
  unplaced,
  courseWarnings,
  dayTimeline,
  bookingsOn,
  STAYS,
  fillersFor,
  mealIdeas,
  travelLeg,
  youtubeNear,
  freeGaps,
  shortHours,
  toMinutes,
  recommendedPlaces,
  togglePick,
  moveToDay,
  moveToIndex,
  removeFromDay,
  OUTINGS,
  TRIPS,
  formatDay,
  routeUrl,
  closedDays,
  nearby,
  nearestKm,
  sortTrips,
  toLocalDate,
  tripRange,
  tripStatus,
  type DayBudget,
  type Day,
  type Place,
  type PlaceArea,
  type Status,
  type PlanItem,
  type Stay,
  type Trip,
  type TimelineEntry,
  type TripBooking,
  type Outing,
} from '@mingdom/trips';
import type { ScreenProps } from './screens.tsx';
import { useWide } from './tickets.tsx';
import {
  AnchorDetail,
  between,
  DetailHost,
  Disclosure,
  DayView,
  KIND_ICON,
  PlaceDetail,
  PlaceRow,
} from './trips-detail.tsx';
import { retryAfterDeploy } from './reload-on-stale.ts';
import { StaysView } from './trips-stays.tsx';
import { GooglePins } from './trips-kml.tsx';
import { showTripAddress, tripFromAddress, type TripViewName } from './trip-address.ts';
import { useHashChange } from './use-hash-change.ts';
import { CourseList } from './trips-course-item.tsx';
import { useTripStore, type TripStore } from './trip-store.ts';
import { AddPlaceForm, LinkList, NoteFeed, NotesPanel } from './trips-notes.tsx';
import { PackingList } from './trips-packing.tsx';
import { DayWeatherLine } from './trips-weather.tsx';
import { BookedCard, BookingList, useBookings } from './trips-booking.tsx';
import { SpendView } from './trips-spend.tsx';
import { PhraseCards } from './trips-phrases.tsx';
import { MealPicks } from './trips-meal.tsx';
import { OutingView } from './outing.tsx';
import { ShareDayButton } from './trips-share.tsx';
import { Card, ScreenHeader, listVariants } from './ui.tsx';

const minutesNow = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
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
      outings={OUTINGS}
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
  outings = [],
  today,
  header,
}: {
  trips: readonly Trip[];
  /** Day trips with a settled course, listed first (#1002). */
  outings?: readonly Outing[];
  today: string;
  header: ReactNode;
}) {
  const sorted = useMemo(() => sortTrips(trips, today), [trips, today]);
  const [openId, setOpenId] = useState<string | null>(
    () => tripFromAddress(window.location.hash)?.id ?? null,
  );
  // A link that only changes the address (notification, home card) opens or closes the trip (#370).
  useHashChange(() => {
    if (!window.location.hash.startsWith('#projects/travel')) return;
    setOpenId(tripFromAddress(window.location.hash)?.id ?? null);
  });
  const open = sorted.find((t) => t.id === openId);
  const back = () => {
    setOpenId(null);
    showTripAddress(null);
  };

  if (open) return <TripDetail trip={open} today={today} onBack={back} />;
  const outing = outings.find((o) => o.id === openId);
  if (outing) return <OutingView outing={outing} today={today} onBack={back} />;

  return (
    <>
      {header}
      <m.div className="stack stack--cards" variants={listVariants} initial="hidden" animate="show">
        {outings.map((o) => (
          <Card
            key={o.id}
            className="trip-card"
            label={`${o.title} 열기`}
            onClick={() => setOpenId(o.id)}
          >
            <div className="trip-card__head">
              <span className="trip-card__emoji" aria-hidden>
                {o.emoji}
              </span>
              <div className="trip-card__text">
                <p className="trip-card__title">{o.title}</p>
                <p className="trip-card__sub">{o.subtitle}</p>
              </div>
            </div>
            <p className="trip-card__status">{o.stops[0]!.time}부터</p>
            <p className="trip-card__dates">
              {o.stops.map((s) => s.name.split(' (')[0]).join(' → ')}
            </p>
          </Card>
        ))}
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
  const group = groupOf(view);
  // Coming back to a group opens the sub-screen I left it on.
  const lastSub = useRef<Partial<Record<GroupId, TripViewName>>>({});
  lastSub.current[group.id] = view;
  useEffect(() => showTripAddress({ id: trip.id, view, day: dayIndex }), [trip.id, view, dayIndex]);
  useHashChange(() => {
    const at = tripFromAddress(window.location.hash);
    if (at?.id !== trip.id) return;
    setView(at.view);
    if (at.day !== null && at.day < trip.days.length) setDayIndex(at.day);
  });
  const store = useTripStore(trip.id);
  const budgets = useMemo(() => dayBudgets(trip.days), [trip.days]);
  const day = trip.days[dayIndex] ?? trip.days[0];
  if (!day) return null;

  return (
    <div className="trip">
      <header className="trip__top trip__top--bar">
        <m.button
          type="button"
          className="pill-button"
          aria-label="여행 목록"
          whileTap={{ scale: 0.94 }}
          onClick={onBack}
        >
          <span aria-hidden>←</span>
        </m.button>
        <div className="trip__title">
          <h1>{trip.title}</h1>
          <p className="trip__range">{tripRange(trip.days)}</p>
        </div>
        <p className="trip__status">{statusText(status)}</p>
      </header>

      <div className="trip-views" role="tablist" aria-label="보기">
        {GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            role="tab"
            aria-selected={group.id === g.id}
            className={`trip-view ${group.id === g.id ? 'is-active' : ''}`}
            onClick={() =>
              setView(g.id === group.id ? view : (lastSub.current[g.id] ?? g.subs[0]![0]))
            }
          >
            {g.label}
          </button>
        ))}
      </div>

      {group.subs.length > 1 && (
        <div className="trip-subs" role="tablist" aria-label={`${group.label} 보기`}>
          {group.subs
            .filter(([v]) => v !== 'stay' || trip.stays)
            .map(([v, label]) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                className={`trip-sub ${view === v ? 'is-active' : ''}`}
                onClick={() => setView(v)}
              >
                {label}
              </button>
            ))}
        </div>
      )}

      {view === 'plan' && (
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
          bookings={trip.bookings ?? []}
          today={today}
          tripTitle={trip.title}
        />
      ) : view === 'places' || view === 'near' ? (
        <Candidates
          key={view}
          date={day.date}
          store={store}
          budgets={budgets}
          near={view === 'near'}
          dates={trip.days.map((d) => d.date)}
          googleLists={trip.googleLists}
          booked={bookedStays(trip.stays?.list ?? [], trip.bookings ?? [])}
        />
      ) : view === 'stay' && trip.stays ? (
        <StaysView store={store} stays={trip.stays} bookings={trip.bookings ?? []} />
      ) : view === 'booking' ? (
        <BookingList
          store={store}
          known={trip.bookings ?? []}
          {...(trip.stays ? { stays: trip.stays.list } : {})}
        />
      ) : view === 'spend' ? (
        <SpendView store={store} bookings={trip.bookings ?? []} />
      ) : view === 'pack' ? (
        <div className="notes-view">
          {status.kind !== 'before' ? (
            <>
              <PhraseCards />
              <PackingList items={trip.packing ?? []} store={store} folded />
            </>
          ) : (
            <>
              <PackingList items={trip.packing ?? []} store={store} />
              <PhraseCards folded />
            </>
          )}
        </div>
      ) : (
        <TripNotes store={store} bookings={trip.bookings ?? []} />
      )}
    </div>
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
  near = false,
  dates,
  googleLists,
  booked,
}: {
  date: string;
  /** Every trip date: rows say which of them a place is closed (no day picker on 후보). */
  dates: readonly string[];
  store: TripStore;
  budgets: DayBudget[];
  /** 후보 › 지금 근처: only what is close and open now. */
  near?: boolean;
  googleLists?: Trip['googleLists'];
  /** Hotels already booked: the only ones the map file carries (#778). */
  booked: readonly Stay[];
}) {
  const [area, setArea] = useState<PlaceArea | null>(null);
  const [onlyPicked, setOnlyPicked] = useState(false);
  // 엄마랑 편한 곳만 (사용자 2026-12-11 "엄마 나이도 있으셔").
  const [easyOnly, setEasyOnly] = useState(false);
  // 유튜브픽 (#564, 사용자 2026-12-17): shops from a food video the user liked.
  const [ytOnly, setYtOnly] = useState(false);
  const [view, setView] = useState<'rank' | 'kind' | 'near' | 'map'>(near ? 'near' : 'rank');
  const [openId, setOpenId] = useState<string | null>(null);
  const picks = picksOf(store.course);
  const places = store.places.filter(
    (p) =>
      (!area || p.area === area || p.id.startsWith('u:')) &&
      (!onlyPicked || picks.includes(p.id)) &&
      (!easyOnly || p.walk === 'easy') &&
      (!ytOnly || !!p.youtube),
  );
  const ytCount = store.places.filter((p) => p.youtube).length;
  const groups = groupPlaces(places, date);
  // 추천순: my ranking first, the rest after; closed that day goes last (사용자 2026-12-10).
  const allOff = (p: Place) => closedDays(p, dates).length === dates.length;
  const ranked = [...places].sort(
    (a, b) => Number(allOff(a)) - Number(allOff(b)) || (a.rank?.n ?? 999) - (b.rank?.n ?? 999),
  );
  const wide = useWide();
  // Fold open: the right panel always shows something, the first place until one is tapped.
  // 지금 근처 (#739): the nearest one found, not a place two hours away.
  const [nearest, setNearest] = useState<string | null>(null);
  const first = near ? places.find((p) => p.id === nearest) : ranked[0];
  const opened = places.find((p) => p.id === openId) ?? (wide ? first : undefined);
  return (
    <div className="trip-split">
      <section className="places" aria-label="후보 장소">
        {!near && <PlacesTop store={store} budgets={budgets} />}
        {!near && (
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
            <button
              type="button"
              aria-pressed={easyOnly}
              className={`trip-chip ${easyOnly ? 'is-active' : ''}`}
              onClick={() => setEasyOnly(!easyOnly)}
            >
              🪑 걷기 적은 곳
            </button>
            {ytCount > 0 && (
              <button
                type="button"
                aria-pressed={ytOnly}
                className={`trip-chip ${ytOnly ? 'is-active' : ''}`}
                onClick={() => setYtOnly(!ytOnly)}
              >
                ▶ 유튜브픽 {ytCount}
              </button>
            )}
          </div>
        )}
        {!near && (
          <GooglePins places={store.places} picks={picks} stays={booked} lists={googleLists} />
        )}
        {!near && (
          <div className="segments places__view" role="radiogroup" aria-label="보기">
            {(['rank', 'kind', 'map'] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                className={`segments__item ${view === v ? 'is-active' : ''}`}
                onClick={() => setView(v)}
              >
                {view === v && <m.span layoutId="places-view-pill" className="segments__pill" />}
                <span className="segments__text">
                  {v === 'rank' ? '추천순' : v === 'kind' ? '종류별' : '지도'}
                </span>
              </button>
            ))}
          </div>
        )}
        {view === 'near' ? (
          <NearbyView
            places={places}
            date={date}
            store={store}
            budgets={budgets}
            openId={openId}
            onOpen={(id) => setOpenId(openId === id ? null : id)}
            onNearest={setNearest}
          />
        ) : view === 'map' ? (
          <PinsView places={places} picks={picks} selected={openId} onSelect={setOpenId} />
        ) : (
          <>
            <div className="places__bar">
              <p className="places__count">{places.length}곳</p>
              <AddPlaceForm store={store} date={date} />
            </div>
            {onlyPicked && !places.length && (
              <p className="trip-empty">아직 고른 곳이 없어요. ♡ 고르기를 눌러 보세요.</p>
            )}
            {view === 'rank' && (
              <ol className="cand-list" aria-label="추천순">
                {ranked.map((p) => (
                  <li key={p.id}>
                    <PlaceRow
                      place={p}
                      date={date}
                      days={dates}
                      store={store}
                      budgets={budgets}
                      active={openId === p.id}
                      onOpen={() => setOpenId(openId === p.id ? null : p.id)}
                    />
                  </li>
                ))}
              </ol>
            )}
            {view === 'kind' &&
              groups.map((g) => (
                <section key={g.key} className="places__group" aria-label={g.label}>
                  <h2 className="places__group-title">
                    {g.label} <span>{g.places.length}</span>
                  </h2>
                  <ul className="cand-list">
                    {g.places.map((p) => (
                      <li key={p.id}>
                        <PlaceRow
                          place={p}
                          date={date}
                          days={dates}
                          store={store}
                          budgets={budgets}
                          active={openId === p.id}
                          onOpen={() => setOpenId(openId === p.id ? null : p.id)}
                        />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
          </>
        )}
      </section>
      <DetailHost
        open={!!opened}
        onClose={() => setOpenId(null)}
        render={(titleId) =>
          opened && (
            <PlaceDetail
              key={opened.id}
              place={opened}
              date={date}
              store={store}
              budgets={budgets}
              titleId={titleId}
              showAddToDay
            />
          )
        }
      />
    </div>
  );
}

/** Picks that found no day yet: said where I pick, not on the day's guide. */
function PlacesTop({ store, budgets }: { store: TripStore; budgets: DayBudget[] }) {
  const left = unplaced(store.course, budgets, store.places);
  if (!left.length) return null;
  const name = (id: string) => store.places.find((p) => p.id === id)?.name.split(' (')[0] ?? id;
  return (
    <section className="course-warn" aria-label="못 넣은 곳">
      <strong>♥ 했지만 일정에 못 넣은 곳</strong>
      <ul>
        {left.map((u) => (
          <li key={u.id}>
            {name(u.id)}: {u.why}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * 근처: what is close to where I am now and open, nearest first (사용자 2026-12-10). Asks for the
 * position only when tapped; before the trip, 나고야역 can stand in to see how it works.
 */
function NearbyView({
  places,
  date,
  store,
  budgets,
  openId,
  onOpen,
  onNearest,
}: {
  places: Place[];
  date: string;
  store: TripStore;
  budgets: DayBudget[];
  openId: string | null;
  onOpen: (id: string) => void;
  /** The closest open place, or null: fills the side panel. */
  onNearest: (id: string | null) => void;
}) {
  type Where = { lat: number; lng: number; label: string };
  const [where, setWhere] = useState<Where | null>(null);
  const [state, setState] = useState<'idle' | 'finding' | 'error'>('idle');
  const station = store.places.find((p) => p.id === 'nagoya-station')?.coord;
  const locate = () => {
    if (!navigator.geolocation) return setState('error');
    setState('finding');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setWhere({ lat: pos.coords.latitude, lng: pos.coords.longitude, label: '지금 위치' });
        setState('idle');
      },
      () => setState('error'),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 120_000 },
    );
  };
  const now = minutesNow();
  const list = where ? nearby(places, where, date, now) : [];
  const far = where ? nearestKm(places, where) > 50 : false;
  const nearestId = far ? null : (list[0]?.place.id ?? null);
  useEffect(() => onNearest(nearestId), [nearestId, onNearest]);
  return (
    <section className="nearby" aria-label="근처">
      <div className="nearby__bar">
        <p className="places__count">
          {where
            ? `${where.label} 기준 · ${formatDay(date)} ${timeText(now)} · 지금 열었거나 곧 여는 곳`
            : '지금 있는 곳에서 가깝고 열려 있는 곳을 찾아요.'}
        </p>
        <div className="nearby__actions">
          <button type="button" className="tool-chip" onClick={locate}>
            {state === 'finding'
              ? '위치 찾는 중…'
              : where?.label === '지금 위치'
                ? '위치 다시 찾기'
                : '내 위치로 찾기'}
          </button>
          {station && (
            <button
              type="button"
              className="tool-chip"
              onClick={() => setWhere({ ...station, label: '나고야역' })}
            >
              나고야역 기준
            </button>
          )}
        </div>
      </div>
      {state === 'error' && (
        <p className="trip-empty" role="alert">
          위치를 못 받았어요. 폰 설정에서 이 사이트의 위치 권한을 켜 주세요.
        </p>
      )}
      {where && far && (
        <p className="trip-empty">
          가까운 후보가 50km 안에 없어요. 여행지에서 열면 근처 곳들이 나와요. 미리 보려면 "나고야역
          기준"을 눌러 보세요.
        </p>
      )}
      {where && !far && !list.length && (
        <p className="trip-empty">지금 열려 있는 가까운 후보가 없어요.</p>
      )}
      {where && !far && list.length > 0 && (
        <ol className="cand-list" aria-label="가까운 순">
          {list.map((n) => (
            <li key={n.place.id}>
              <PlaceRow
                place={n.place}
                date={date}
                store={store}
                budgets={budgets}
                active={openId === n.place.id}
                onOpen={() => onOpen(n.place.id)}
                meta={[
                  n.mode === 'walk' ? `걸어서 ${n.minutes}분` : `이동 약 ${n.minutes}분`,
                  n.open === null
                    ? '영업시간 확인 전'
                    : n.open.now
                      ? `영업 중 · ${timeText(n.open.until)}까지`
                      : `${timeText(n.open.from)}에 열어요`,
                ].join(' · ')}
              />
            </li>
          ))}
        </ol>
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
}: {
  places: Place[];
  picks: string[];
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const missing = places.filter((p) => !p.coord).length;
  return (
    <div className="trip-pins">
      <Suspense
        fallback={<div className="trip-pins__map trip-pins__loading">지도 불러오는 중…</div>}
      >
        <TripMap places={places} picks={picks} selected={selected} onSelect={onSelect} />
      </Suspense>
      <p className="places__count">
        핀 {places.length - missing}곳 · ♥ 고른 곳은 빨간 테두리 · 핀을 누르면 자세히 나와요
        {missing > 0 && ` · ${missing}곳은 좌표 확인 전이라 목록에만 있어요`}
      </p>
    </div>
  );
}

/**
 * Three places, each going one way down (사용자 2026-12-14: "일정 / 후보 / 메모나 기록 자료, 그 안에서
 * 하위 탭으로 뻗는 단방향 구조"): 일정 is the day's guide; 후보 is where to go and sleep; 기록 is what
 * I booked, spent, noted and packed.
 */
type GroupId = 'plan' | 'find' | 'log';
const GROUPS: { id: GroupId; label: string; subs: [TripViewName, string][] }[] = [
  { id: 'plan', label: '일정', subs: [['plan', '일정']] },
  {
    id: 'find',
    label: '후보',
    subs: [
      ['places', '장소'],
      ['stay', '숙소'],
      ['near', '지금 근처'],
    ],
  },
  {
    id: 'log',
    label: '기록',
    subs: [
      ['booking', '예약'],
      ['spend', '지출'],
      ['notes', '메모'],
      ['pack', '준비물'],
    ],
  },
];
const groupOf = (v: TripViewName) =>
  GROUPS.find((g) => g.subs.some(([s]) => s === v)) ?? GROUPS[0]!;

/** One day as a single timetable: fixed things (flights, trains, the inn) and my picked places. */
const BOOKED_ICON = { flight: '✈️', stay: '🏨', train: '🚄', tour: '🚌', other: '🎫' } as const;

/** Dot colour on the timeline: booked green, meals orange, places blue, moving grey. */
const toneOf = (item: PlanItem) =>
  item.booking || item.fixed
    ? 'ok'
    : item.kind === 'food'
      ? 'food'
      : item.kind === 'sight'
        ? 'sight'
        : 'move';

function ScheduleView({
  day,
  index,
  store,
  budgets,
  days,
  today,
  tripTitle,
  bookings = [],
}: {
  day: Day;
  index: number;
  store: TripStore;
  budgets: DayBudget[];
  days: Day[];
  today: string;
  tripTitle: string;
  bookings?: TripBooking[];
}) {
  const { course, setCourse: onChange } = store;
  const date = day.date;
  const wide = useWide();
  const [picked, setPicked] = useState<string | null>(null);
  const byId = useMemo(() => new Map(store.places.map((p) => [p.id, p])), [store.places]);
  const ids = course[date] ?? [];
  const warnings = courseWarnings(course, store.places, date);
  const timeline = dayTimeline(day, ids, store.places);
  // Known bookings with what I saved for them (number, link), as in 예약 (#567).
  const bookingViews = useBookings(store, bookings);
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
  const placesIn = timeline.flatMap((e) => (e.kind === 'place' ? [e.row] : []));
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

  const placeRow = (id: string, handle: ReactNode) => {
    // From the order, not a counter: CourseList re-renders rows on its own while dragging.
    const n = order.indexOf(id) + 1;
    const place = byId.get(id);
    const entry = timeline.find((e) => e.kind === 'place' && e.row.id === id);
    const row = entry?.kind === 'place' ? entry.row : undefined;
    if (!place) return null;
    const before = entry ? timeline.slice(0, timeline.indexOf(entry)).reverse() : [];
    const prevEntry = before.find((e) => e.kind === 'place');
    const prev = prevEntry?.kind === 'place' ? byId.get(prevEntry.row.id) : undefined;
    const memo = store.entries.find(
      (e) => e.scope === id && (e.kind === 'note' || e.kind === 'link'),
    );
    return (
      <>
        {row?.travel ? (
          prev ? (
            <a
              className="course-item__travel course-item__travel--link"
              href={routeUrl([prev, place], row.travelMode === 'walk' ? 'walking' : 'transit')}
              target="_blank"
              rel="noreferrer"
              aria-label={`${prev.name} → ${place.name} ${row.travelMode === 'walk' ? '걸어서' : '대중교통'} 길찾기, 약 ${row.travel}분`}
            >
              {row.travelMode === 'walk' ? '걸어서' : '이동'} 약 {row.travel}분 (예상){' '}
              <span className="tl-go">길찾기 ›</span>
            </a>
          ) : (
            <span className="course-item__travel">
              {row.travelMode === 'walk' ? '걸어서' : '이동'} 약 {row.travel}분 (예상)
            </span>
          )
        ) : null}
        <span className="course-item__time-col">
          {row ? (row.overflow ? '—' : timeText(row.start)) : ''}
          <small>{row && !row.overflow ? `~${timeText(row.end)}` : ''}</small>
        </span>
        <span className="tl-dot course-item__num" aria-hidden="true">
          {n}
        </span>
        <div className="course-item__body">
          {openButton(
            id,
            place.name,
            <>
              <strong>{place.name}</strong>
              {nowBadge(id)}
              {row?.warn ? (
                <span className="course-item__warn">{row.warn}</span>
              ) : memo ? (
                <span className="course-item__memo">📝 {memo.body || memo.title || memo.url}</span>
              ) : (
                <span className="course-item__meta">{shortHours(place.hours, date)}</span>
              )}
            </>,
          )}
        </div>
        {place.photo && (
          <img
            className="course-item__thumb"
            src={place.photo.src}
            width={44}
            height={44}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
          />
        )}
        {handle}
      </>
    );
  };

  /** What the detail adds for a place in the day: order, another day, remove. */
  const editActions = (id: string, name: string) => {
    const at = order.indexOf(id);
    return (
      <div className="pd__edit" role="group" aria-label="일정 고치기">
        <button
          type="button"
          aria-label={`${name} 위로`}
          disabled={at <= 0}
          onClick={() => onChange(moveToIndex(course, date, id, ids.indexOf(order[at - 1]!)))}
        >
          ↑ 앞으로
        </button>
        <button
          type="button"
          aria-label={`${name} 아래로`}
          disabled={at === order.length - 1}
          onClick={() => onChange(moveToIndex(course, date, id, ids.indexOf(order[at + 1]!)))}
        >
          ↓ 뒤로
        </button>
        <select
          aria-label={`${name} 다른 날로`}
          value=""
          onChange={(e) => {
            if (e.target.value) {
              onChange(moveToDay(course, date, e.target.value, id, store.places));
              setPicked(null);
            }
          }}
        >
          <option value="">다른 날로…</option>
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
          className="pd__remove"
          aria-label={`${name} 빼기`}
          onClick={() => {
            onChange(removeFromDay(course, date, id));
            setPicked(null);
          }}
        >
          일정에서 빼기
        </button>
      </div>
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
  /** `b:<id>` is a booking opened from 이날 예약한 것 (#567). */
  const bookingOpen = (key: string) =>
    key.startsWith('b:') ? bookingViews.find((v) => v.key === key.slice(2)) : undefined;
  const fallback =
    timeline.find((e) => e.kind === 'place') ??
    timeline.find((e) => e.kind === 'anchor' && e.item.map);
  // Wide (Fold open): something is always shown on the right. Folded: only what was tapped.
  const selected =
    picked && (timeline.some((e) => keyOf(e) === picked) || mealOpen(picked) || bookingOpen(picked))
      ? picked
      : wide && fallback
        ? keyOf(fallback)
        : null;
  const detailOf = (key: string, titleId?: string) => {
    // The same booking card as 예약, with the number and link I saved (#567).
    const open = bookingOpen(key);
    if (open) {
      const known = bookings.find((b) => b.id === open.key);
      return (
        <BookedCard
          key={key}
          b={open}
          store={store}
          known={known}
          stay={STAYS.find((x) => x.id === open.stayId)}
          titleId={titleId}
        />
      );
    }
    // A restaurant opened from the cards under a meal (#401).
    const meal = mealOpen(key);
    if (meal)
      return (
        <PlaceDetail
          key={key}
          place={meal}
          date={date}
          store={store}
          budgets={budgets}
          titleId={titleId}
          showAddToDay
        />
      );
    const e = timeline.find((t) => keyOf(t) === key);
    if (!e) return null;
    if (e.kind === 'anchor')
      return (
        <AnchorDetail
          key={key}
          item={e.item}
          day={day}
          titleId={titleId}
          booking={bookingViews.find((v) => v.key === e.item.booking)}
          known={bookings.find((b) => b.id === e.item.booking)}
          store={store}
          stay={STAYS.find((x) => x.id === bookings.find((b) => b.id === e.item.booking)?.stayId)}
        />
      );
    const place = byId.get(e.row.id);
    if (!place) return null;
    return (
      <PlaceDetail
        key={key}
        place={place}
        date={date}
        store={store}
        budgets={budgets}
        titleId={titleId}
        stop={day.plan.find((p) => p.place === place.id)}
        actions={editActions(place.id, place.name)}
      />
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

  const gaps = freeGaps(timeline, 90, toMinutes(day.start ?? '09:30'));
  const dayBookings = bookingsOn(bookings, date);
  const numberOf = (id: string) => bookingViews.find((v) => v.key === id)?.number;
  const bookingOf = (item: PlanItem) => bookings.find((b) => b.id === item.booking);
  const booked = (item: PlanItem) => !!bookingOf(item);
  /** Under a booked row: arrival and trip time, then the seat. */
  const ticketLine = (item: PlanItem) => {
    const b = bookingOf(item);
    if (!b || item.time !== b.fromTime) return null;
    // Only a same-day ride has an arrival: a round trip's toTime is the way back (#660).
    const arrive =
      b.toTime && b.from === b.to
        ? `${b.toTime} 도착 · ${between(b.fromTime ?? '', b.toTime)}`
        : '';
    if (!arrive && !b.seat) return null;
    return (
      <span className="tl-ticket">
        {arrive && <b>{arrive}</b>}
        {b.seat && <span>{b.seat}</span>}
      </span>
    );
  };
  // 오전 · 오후 · 저녁 headers inside the one list, so dragging still works across them.
  const partOf = (m: number) => (m < 12 * 60 ? '오전' : m < 17 * 60 ? '오후' : '저녁');
  let part = '';
  const items = timeline.flatMap((e, i) => {
    const row =
      e.kind === 'anchor'
        ? { key: `a:${e.item.time}:${e.item.title}` }
        : { key: e.row.id, dragId: e.row.id };
    const p = partOf(e.kind === 'anchor' ? e.time : e.row.start);
    const head = p !== part ? [{ key: `sec:${p}` }] : [];
    part = p;
    return [...head, row, ...(gaps.some((g) => g.after === i) ? [{ key: `gap:${i}` }] : [])];
  });
  const fillGap = (after: number, id: string) => {
    // Put it right after the rows before the gap, so it lands in that free time.
    const before = timeline.slice(0, after + 1).filter((t) => t.kind === 'place').length;
    let next = moveToIndex(addToDay(course, date, id), date, id, before);
    if (!picksOf(next).includes(id)) next = togglePick(next, id);
    onChange(next);
  };
  // Restaurants under a lunch or dinner (#399), until one is picked right after it.
  /**
   * One line beside a meal (#568, 사용자 2026-12-17 "장소 생각해서 언제 먹으면 좋을지"): the
   * 유튜브픽 nearest to where the meal is, open that day. Shown even when the meal names its place.
   */
  // 유튜브픽 already in the day (a meal names it, or I picked it): not offered beside another meal.
  const ytInDay = store.places
    .filter(
      (p) =>
        p.youtube &&
        (ids.includes(p.id) ||
          day.plan.some((i) => i.place === p.id || i.title.includes(p.name.split(' (')[0]!))),
    )
    .map((p) => p.id);
  // A restaurant already on the timeline around this meal (±90 min): the meal is decided.
  const mealDecided = (time: number) =>
    timeline.some(
      (t) =>
        t.kind === 'place' &&
        ['food', 'cafe'].includes(byId.get(t.row.id)?.category ?? '') &&
        Math.abs(t.row.start - time) <= 90,
    );
  const youtubeLine = (e: TimelineEntry) => {
    const at = timeline.indexOf(e);
    // A restaurant I picked: offer the nearest 유튜브픽 for that time of day, unless it is one.
    if (e.kind === 'place') {
      const here = byId.get(e.row.id);
      if (!here || here.category !== 'food' || here.youtube) return null;
      const word = e.row.start < 11 * 60 ? '아침' : e.row.start < 16 * 60 ? '점심' : '저녁';
      const yt = youtubeNear(store.places, date, word, here, ytInDay);
      return yt ? ytButton(yt, here) : null;
    }
    // Its restaurant is the next row, with its own line: one suggestion per meal, not two (사용자
    // 2026-12-17 "중복되는 정보도 있어").
    if (mealDecided(e.time)) return null;
    const around = [...timeline.slice(0, at).reverse(), ...timeline.slice(at + 1)].find(
      (t) => t.kind === 'place',
    );
    const near =
      (e.item.place ? byId.get(e.item.place) : undefined) ??
      (around?.kind === 'place' ? byId.get(around.row.id) : undefined);
    const yt = youtubeNear(store.places, date, e.item.title, near, ytInDay);
    return yt ? ytButton(yt, near) : null;
  };
  const ytButton = (yt: Place, near: Place | undefined) => {
    const leg = near && near.id !== yt.id ? travelLeg(near, yt) : null;
    const how =
      leg && leg.mode !== 'unknown'
        ? ` · ${leg.mode === 'walk' ? '걸어서' : '이동'} ${leg.minutes}분`
        : '';
    return (
      <button
        type="button"
        className="meal-yt"
        aria-label={`${near ? '유튜브픽 근처' : '유튜브픽 추천'}: ${yt.name}${how}`}
        onClick={() => setPicked(`meal:${yt.id}`)}
      >
        <span className="meal-yt__badge" aria-hidden>
          ▶
        </span>
        <span className="meal-yt__text">
          <small>{near ? '유튜브픽 근처' : '유튜브픽 추천'}</small>
          <b>{yt.name.split(' (')[0]}</b>
          {how && <small>{how.slice(3)}</small>}
        </span>
        <span className="meal-yt__more" aria-hidden>
          ›
        </span>
      </button>
    );
  };
  const mealRow = (e: TimelineEntry) => {
    const at = timeline.indexOf(e);
    if (e.kind !== 'anchor') return null;
    // A meal that already names its restaurant ("저녁 · 야바톤 …") needs no ideas.
    if (/ · /.test(e.item.title)) return null;
    // A restaurant already picked around this meal (±90 min) means the meal is decided.
    if (mealDecided(e.time)) return null;
    const ideas = mealIdeas(
      store.places,
      picksOf(course),
      e.item.area ?? theme,
      date,
      e.item.title,
    );
    if (!ideas.length) return null;
    const after = timeline.slice(at + 1).find((t) => t.kind === 'place');
    return (
      <MealPicks
        meal={e.item.title}
        ideas={ideas}
        date={date}
        nextStop={after?.kind === 'place' ? byId.get(after.row.id) : undefined}
        onAdd={e.time < toMinutes(day.start ?? '09:30') ? undefined : (id) => fillGap(at, id)}
        open={picked?.startsWith('meal:') ? picked.slice(5) : null}
        onOpen={(id) => setPicked(id ? `meal:${id}` : null)}
        // Fold open shows it in the right panel like every other row.
        detail={null}
      />
    );
  };
  const gapRow = (after: number) => {
    const gap = gaps.find((g) => g.after === after);
    if (!gap) return null;
    const length = gap.end - gap.start;
    const ideasForGap = fillersFor(
      store.places,
      picksOf(course),
      theme,
      date,
      length,
      3,
      gap.start,
    );
    const text = `빈 시간 ${timeText(gap.start)}–${timeText(gap.end)} · 약 ${
      length >= 60 ? `${Math.round(length / 30) / 2}시간` : `${length}분`
    }`;
    if (!ideasForGap.length) return <p className="course-gap course-gap--quiet">{text}</p>;
    return (
      <details className="course-gap">
        <summary>＋ {text} · 채울 곳 보기</summary>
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
      </details>
    );
  };

  return (
    <div className="trip-split">
      <section className="places schedule" aria-label="하루 일정">
        <header className="schedule__head">
          <p className="schedule__date">{formatDay(date)}</p>
          <div className="schedule__eyebrow-row">
            <h2>{day.title}</h2>
            <span className="schedule__acts">
              {ids.length > 0 && (
                <a
                  className="tool-chip"
                  href={routeUrl(ids.map((id) => byId.get(id)).filter((p): p is Place => !!p))}
                  target="_blank"
                  rel="noreferrer"
                >
                  경로 지도
                </a>
              )}
              <ShareDayButton
                text={() => dayShareText(tripTitle, day, index, timeline, store.places)}
              />
            </span>
          </div>
          {placesIn.length > 0 && (
            <p className="schedule__sum">
              <span>
                <b>{placesIn.length}</b>곳
              </span>
              <span>
                <b>
                  {timeText(placesIn[0]!.start)}–{timeText(placesIn.at(-1)!.end)}
                </b>
              </span>
              <span>
                이동 약 <b>{placesIn.reduce((t, r) => t + (r.travel ?? 0), 0)}</b>분
              </span>
            </p>
          )}
          <DayWeatherLine date={date} area={theme} today={today} />
        </header>

        {dayBookings.length > 0 && (
          <section className="day-booked" aria-label="오늘 예약한 것">
            <p className="day-booked__title">✓ 이날 예약한 것</p>
            <ul>
              {dayBookings.map((b) => (
                <li key={`${b.id}:${b.at}`}>
                  <button
                    type="button"
                    className="day-booked__open"
                    aria-expanded={selected === `b:${b.id}`}
                    onClick={() =>
                      setPicked(selected === `b:${b.id}` && !wide ? null : `b:${b.id}`)
                    }
                  >
                    <span aria-hidden="true">{BOOKED_ICON[b.kind]}</span>
                    <span className="day-booked__line">{b.line}</span>
                    {b.seat && <span className="day-booked__seat">{b.seat}</span>}
                    {numberOf(b.id) && (
                      <span className="day-booked__no">예약번호 {numberOf(b.id)}</span>
                    )}
                    {bookings.find((k) => k.id === b.id)?.account?.other && (
                      <span className="day-booked__other">
                        ⚠ {bookings.find((k) => k.id === b.id)?.site ?? ''} 다른 계정
                      </span>
                    )}
                    <span className="day-booked__more" aria-hidden="true">
                      ›
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {ideas.length > 0 && !ids.length && (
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
            if (item.dragId) {
              const e = timeline.find((t) => t.kind === 'place' && t.row.id === item.dragId);
              return (
                <>
                  {placeRow(item.dragId, handle)}
                  {e && youtubeLine(e)}
                </>
              );
            }
            if (item.key.startsWith('gap:')) return gapRow(Number(item.key.slice(4)));
            if (item.key.startsWith('sec:'))
              return <span className="schedule__part">{item.key.slice(4)}</span>;
            const e = timeline.find(
              (t) => t.kind === 'anchor' && `a:${t.item.time}:${t.item.title}` === item.key,
            );
            if (e?.kind !== 'anchor') return null;
            return (
              <>
                <span className="course-item__time-col">{e.item.time}</span>
                <span
                  className={`tl-dot tl-dot--fixed tl-dot--${toneOf(e.item)}`}
                  aria-hidden="true"
                />
                <div className="course-item__body">
                  {openButton(
                    item.key,
                    e.item.title,
                    <>
                      <strong>
                        {e.item.title}
                        {booked(e.item) ? (
                          <span className="trip-badge trip-booked">예약 완료</span>
                        ) : (
                          e.item.fixed && <span className="trip-badge trip-fixed">확정</span>
                        )}
                      </strong>
                      {nowBadge(item.key)}
                      {ticketLine(e.item)}
                      {e.item.note && <span className="course-item__meta">{e.item.note}</span>}
                    </>,
                  )}
                  {e.item.options?.length ? (
                    <span
                      className="tl-options"
                      role="group"
                      aria-label={`${e.item.title} 고를 것`}
                    >
                      {e.item.options.map((o) => (
                        <button key={o.id} type="button" onClick={() => setPicked(item.key)}>
                          {o.title.split(' (')[0]}
                        </button>
                      ))}
                    </span>
                  ) : null}
                </div>
                {youtubeLine(e)}
                {mealRow(e)}
              </>
            );
          }}
        />

        {!ids.length && !travelDay && (
          <p className="trip-empty">
            아직 고른 곳이 없어요. "후보"에서 ♡를 누르면 시간에 맞춰 알아서 들어가요.
          </p>
        )}

        <div className="schedule__more">
          {day.plan.length > 0 && (
            <Disclosure label="💡 갈아탈 옵션 보기 (처음 짠 계획)">
              <DayView day={day} index={index} />
            </Disclosure>
          )}
          <Disclosure label="전체 일정 한눈에">
            <ol className="course-overview__days" aria-label="전체 일정">
              {days.map((d) => {
                const rows = dayTimeline(d, course[d.date] ?? [], store.places);
                return (
                  <li key={d.date}>
                    <p className="course-overview__day">
                      <strong>{formatDay(d.date)}</strong> ·{' '}
                      {(d.minutes ?? 600) === 0
                        ? '귀국'
                        : areaLabel(themeOf(course, d.date, d.area))}
                    </p>
                    <ul>
                      {rows.map((r) =>
                        r.kind === 'anchor' ? (
                          <li key={`a${r.item.time}${r.item.title}`} className="is-fixed">
                            <span>{r.item.time}</span> {r.item.title}
                          </li>
                        ) : (
                          <li key={r.row.id}>
                            <span>{r.row.overflow ? '—' : timeText(r.row.start)}</span>{' '}
                            {byId.get(r.row.id)?.name}
                          </li>
                        ),
                      )}
                    </ul>
                  </li>
                );
              })}
            </ol>
          </Disclosure>
        </div>
      </section>
      <DetailHost
        open={!!selected}
        onClose={() => setPicked(null)}
        render={(titleId) => (selected ? detailOf(selected, titleId) : null)}
      />
    </div>
  );
}

/** 기록 › 메모: the whole trip, the picked day (write here), then every note left on a day or place. */
function TripNotes({ store, bookings }: { store: TripStore; bookings: TripBooking[] }) {
  const reviews = store.entries.filter((e) => e.kind === 'review');
  const placeName = (id: string) =>
    store.places.find((p) => p.id === id)?.name.split(' (')[0] ?? '';
  const whereOf = (scope: string) =>
    scope === 'stay'
      ? '숙소'
      : scope === 'trip' || /^\d{4}-\d{2}-\d{2}$/.test(scope)
        ? ''
        : placeName(scope);
  return (
    <div className="notes-view">
      {store.status === 'offline' && (
        <p className="trip-empty" role="status">
          지금은 저장소에 연결하지 못했어요. 적은 메모·지출은 이 폰에 두었다가 연결되면 보낼게요.
        </p>
      )}
      <NoteFeed store={store} whereOf={whereOf} />
      <LinkList store={store} whereOf={() => '예약'} known={bookings} />
      {reviews.length > 0 && (
        <section className="notes" aria-label="내 후기">
          <h2 className="notes__title">⭐ 내 후기</h2>
          <ul className="notes__list">
            {reviews.map((r) => (
              <li key={r.id} className="note">
                <span className="note__tag">{placeName(r.scope)}</span>
                <p>
                  ★{r.rating}
                  {r.body ? ` · ${r.body}` : ''}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
