import { m } from 'motion/react';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  SITUATIONS,
  addToDay,
  areaLabel,
  autoCourse,
  autoPlace,
  dayBudgets,
  picksOf,
  pickPlace,
  scheduleDay,
  setTheme,
  timeText,
  themeOf,
  unpickPlace,
  unplaced,
  courseWarnings,
  moveInDay,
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
  type Day,
  type Place,
  type PlaceArea,
  type PlanItem,
  type Status,
  type SwapOption,
  type Tag,
  type Trip,
} from '@mingdom/trips';
import type { ScreenProps } from './screens.tsx';
import { useWide } from './tickets.tsx';
import { CourseList } from './trips-course-item.tsx';
import { useTripStore, type TripStore } from './trip-store.ts';
import { AddPlaceForm, NotesPanel, ReviewForm } from './trips-notes.tsx';
import { Card, ScreenHeader, itemVariants, listVariants } from './ui.tsx';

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
  const [openId, setOpenId] = useState<string | null>(null);
  const open = sorted.find((t) => t.id === openId);

  if (open) return <TripDetail trip={open} today={today} onBack={() => setOpenId(null)} />;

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
  const [dayIndex, setDayIndex] = useState(status.kind === 'during' ? status.dayIndex : 0);
  const [view, setView] = useState<'plan' | 'places' | 'course' | 'notes'>('plan');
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
        {(['plan', 'places', 'course', 'notes'] as const).map((v) => (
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

      {view === 'plan' ? (
        /* Keyed by date: a new day starts on its own first time slot with options. */
        <>
          <DayView key={day.date} day={day} index={dayIndex} />
          <NotesPanel
            store={store}
            scope={day.date}
            name={`${formatDay(day.date)} 메모`}
            heading={`${formatDay(day.date)} 메모·링크`}
          />
        </>
      ) : view === 'places' ? (
        <Candidates date={day.date} store={store} budgets={budgets} />
      ) : view === 'course' ? (
        <CourseView
          date={day.date}
          store={store}
          budgets={budgets}
          dayStart={day.start ?? '09:30'}
          days={trip.days}
        />
      ) : (
        <TripNotes store={store} date={day.date} />
      )}

      <p className="trip__foot">
        {view === 'plan'
          ? '시간을 누르면 그 시간에 갈아탈 옵션과 지도가 나와요. "확정"은 예약한 것, 나머지는 후보예요.'
          : view === 'places'
            ? '시간·휴관일은 출처 페이지 기준이에요. 연말연시·겨울엔 바뀔 수 있어 가기 전 한 번 더 확인하세요.'
            : view === 'course'
              ? '고른 코스와 메모는 서버에 저장돼 폰·노트북 어디서든 같아요.'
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
        <p className="trip-badge trip-candidate">코스 후보 · 아직 정하는 중</p>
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
  const places = store.places.filter((p) => !area || p.area === area || p.id.startsWith('u:'));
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
      </div>
      <AddPlaceForm store={store} date={date} />
      <p className="places__count">
        {places.length}곳 · {formatDay(date)} 기준
      </p>
      <ul className="places__list">
        {places.map((p) => (
          <li key={p.id}>
            <PlaceCard place={p} date={date} store={store} budgets={budgets} />
          </li>
        ))}
      </ul>
    </section>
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
      ? `${formatDay(placedOn)} 코스에 넣었어요`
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
      {place.photo && (
        <figure className="place__photo">
          <img
            src={place.photo.src}
            width={place.photo.w}
            height={place.photo.h}
            alt={`${place.name} 사진`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
          />
          <figcaption>
            <a href={place.photo.page} target="_blank" rel="noreferrer">
              사진: {place.photo.credit}
            </a>
            {' · '}
            {place.photo.licenseUrl ? (
              <a href={place.photo.licenseUrl} target="_blank" rel="noreferrer">
                {place.photo.license}
              </a>
            ) : (
              place.photo.license
            )}
          </figcaption>
        </figure>
      )}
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
            aria-label={`${place.name} ${chosen ? '코스에서 빼기' : '코스에 담기'}`}
            onClick={() =>
              onChange(
                chosen ? removeFromDay(course, date, place.id) : addToDay(course, date, place.id),
              )
            }
          >
            {chosen ? '✓ 이 날 코스에 담음' : '+ 이 날(날짜 직접 지정) 코스에 담기'}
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

const VIEW_LABEL = { plan: '일정', places: '후보', course: '코스', notes: '메모' } as const;

/** One day's chosen course, in visiting order, with warnings for closed places. */
function CourseView({
  date,
  store,
  budgets,
  dayStart,
  days,
}: {
  date: string;
  store: TripStore;
  budgets: DayBudget[];
  dayStart: string;
  days: Day[];
}) {
  const { course, setCourse: onChange } = store;
  const [memoOpen, setMemoOpen] = useState<string | null>(null);
  const byId = useMemo(() => new Map(store.places.map((p) => [p.id, p])), [store.places]);
  const ids = course[date] ?? [];
  const warnings = courseWarnings(course, store.places, date);
  const left = unplaced(course, budgets, store.places);
  const rows = scheduleDay(ids, store.places, date, dayStart);
  const theme = themeOf(course, date);
  const tools = (
    <>
      <div className="trip-chips" role="group" aria-label="이 날 행선지">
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
      {picksOf(course).length > 0 && (
        <button
          type="button"
          className="notes__save"
          onClick={() => onChange(autoCourse(course, budgets, store.places).course)}
        >
          다시 자동으로 짜기
        </button>
      )}
    </>
  );
  const overview = (
    <section className="course-overview" aria-label="전체 일정">
      <h2 className="notes__title">전체 일정</h2>
      <ol className="course-overview__days">
        {days.map((d) => {
          const list = course[d.date] ?? [];
          const times = scheduleDay(list, store.places, d.date, d.start ?? '09:30');
          return (
            <li key={d.date}>
              <p className="course-overview__day">
                <strong>{formatDay(d.date)}</strong> · {areaLabel(themeOf(course, d.date))}
              </p>
              {list.length === 0 ? (
                <p className="course-overview__empty">
                  {(d.minutes ?? 600) === 0 ? '이동하는 날' : '아직 비어 있어요'}
                </p>
              ) : (
                <ul>
                  {times.map((r) => (
                    <li key={r.id}>
                      <span>{timeText(r.start)}</span> {byId.get(r.id)?.name}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
  if (!ids.length)
    return (
      <section className="places" aria-label="내 코스">
        {tools}
        <p className="trip-empty">
          {formatDay(date)}에 아직 담은 곳이 없어요. "후보"에서 ♡ 고르기를 누르면 알아서 들어가요.
        </p>
        {overview}
      </section>
    );
  return (
    <section className="places" aria-label="내 코스">
      {tools}
      <p className="places__count">
        {formatDay(date)} · {ids.length}곳 · 예상 시각 기준 · 합계{' '}
        {Math.round(ids.reduce((sum, id) => sum + (byId.get(id)?.stay ?? 90), 0) / 6) / 10}시간
      </p>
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
      <a
        className="course-route"
        href={routeUrl(ids.map((id) => byId.get(id)).filter((p): p is Place => !!p))}
        target="_blank"
        rel="noreferrer"
      >
        🗺️ 하루 경로 구글맵으로 보기
      </a>
      <CourseList
        ids={ids}
        nameOf={(id) => byId.get(id)?.name ?? id}
        onMove={(id, to) => onChange(moveToIndex(course, date, id, to))}
        renderRow={(id, i, handle) => {
          const place = byId.get(id);
          const row = rows.find((r) => r.id === id);
          if (!place) return null;
          const memos = store.entries.filter(
            (e) => e.scope === id && (e.kind === 'note' || e.kind === 'link'),
          );
          const open = memoOpen === id;
          return (
            <>
              {handle}
              <span className="course-item__num" aria-hidden="true">
                {i + 1}
              </span>
              <div className="course-item__body">
                <strong>{place.name}</strong>
                {row && (
                  <span className="course-item__time">
                    {timeText(row.start)}–{timeText(row.end)}
                  </span>
                )}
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
              <div className="course-item__btns">
                <button
                  type="button"
                  aria-label={`${place.name} 위로`}
                  disabled={i === 0}
                  onClick={() => onChange(moveInDay(course, date, id, -1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label={`${place.name} 아래로`}
                  disabled={i === ids.length - 1}
                  onClick={() => onChange(moveInDay(course, date, id, 1))}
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
                  <option value="">날짜</option>
                  {days
                    .filter((d) => d.date !== date)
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
            </>
          );
        }}
      />
      <NotesPanel
        store={store}
        scope={date}
        name={`${formatDay(date)} 메모`}
        heading={`${formatDay(date)} 메모`}
      />
      {overview}
    </section>
  );
}

/** Free notes and links: for the whole trip and for the picked day. */
function TripNotes({ store, date }: { store: TripStore; date: string }) {
  return (
    <div className="notes-view">
      {store.status === 'offline' && (
        <p className="trip-empty" role="status">
          저장소에 연결하지 못해 메모를 저장할 수 없어요. 새로고침하거나 잠시 뒤 다시 열어 보세요.
        </p>
      )}
      <NotesPanel store={store} scope="trip" name="여행 전체 메모" heading="여행 전체" />
      <NotesPanel
        store={store}
        scope={date}
        name={`${formatDay(date)} 메모`}
        heading={formatDay(date)}
      />
    </div>
  );
}
