import { m } from 'motion/react';
import { useMemo, useState, type ReactNode } from 'react';
import {
  SITUATIONS,
  TAG_LABEL,
  TRIPS,
  formatDay,
  mapUrl,
  optionsFor,
  sortTrips,
  toLocalDate,
  tripRange,
  tripStatus,
  type Day,
  type PlanItem,
  type Status,
  type Tag,
  type Trip,
} from '@mingdom/trips';
import type { ScreenProps } from './screens.tsx';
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

/** The "여행" tab. Trips live in @mingdom/trips (code, not GitHub), so they show even mid-refresh. */
export function TripsScreen({ data, loading, refresh }: ScreenProps) {
  return (
    <TripsView
      trips={TRIPS}
      today={toLocalDate(new Date())}
      header={
        <ScreenHeader
          eyebrow="일정 & 여행"
          title="여행"
          fetchedAt={data.fetchedAt}
          loading={loading}
          onRefresh={refresh}
        />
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

      <m.div
        key={day.date}
        className="trip__board"
        variants={listVariants}
        initial="hidden"
        animate="show"
      >
        <DayPlan day={day} index={dayIndex} />
        <Options day={day} />
      </m.div>

      <p className="trip__foot">
        "확정"은 예약한 것, 나머지는 후보예요. 정해지면 채팅으로 알려 주세요.
      </p>
    </div>
  );
}

function MapLink({ query, place }: { query: string; place: string }) {
  return (
    <a
      className="map-link"
      href={mapUrl(query)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${place} 지도 열기`}
    >
      <span aria-hidden>📍</span> 지도
    </a>
  );
}

function DayPlan({ day, index }: { day: Day; index: number }) {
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
            <li key={i} className="timeline__stop">
              <span className="timeline__time">{item.time || '·'}</span>
              <span className="timeline__icon" aria-hidden>
                {item.kind ? KIND_ICON[item.kind] : '•'}
              </span>
              <span className="timeline__what">
                <span className="timeline__title">{item.title}</span>
                {item.note && <span className="timeline__note">{item.note}</span>}
                {(item.fixed || item.map) && (
                  <span className="timeline__actions">
                    {item.fixed && <span className="trip-badge trip-fixed">확정</span>}
                    {item.map && <MapLink query={item.map} place={item.title} />}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ol>
      )}
    </m.section>
  );
}

function Options({ day }: { day: Day }) {
  const [tag, setTag] = useState<Tag | null>(null);
  const shown = useMemo(() => optionsFor(day, tag), [day, tag]);

  return (
    <m.section variants={itemVariants} className="trip-options" aria-label="갈아탈 옵션">
      <div className="section__head">
        <h2>갈아탈 옵션</h2>
      </div>
      {day.options.length === 0 ? (
        <p className="card trip-muted">이날은 옵션이 없어요.</p>
      ) : (
        <>
          {day.optionsWhen && <p className="trip-muted">{day.optionsWhen}</p>}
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
            <p className="card trip-muted">이날은 맞는 옵션이 없어요. 다른 상황을 골라 보세요.</p>
          ) : (
            shown.map((o) => (
              <article key={o.id} className="card trip-option">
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
                  <MapLink query={o.map} place={o.title} />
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
    </m.section>
  );
}
