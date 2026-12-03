import { useMemo, useState } from 'react';
import {
  formatDay,
  mapUrl,
  optionsFor,
  toLocalDate,
  tripStatus,
  type Day,
  type PlanItem,
  type Status,
  type Tag,
} from './plan.ts';
import { useTheme, type ThemeChoice } from './theme.ts';
import { SITUATIONS, TRIP } from './trip.ts';

const KIND_ICON: Record<NonNullable<PlanItem['kind']>, string> = {
  flight: '✈️',
  train: '🚆',
  bus: '🚌',
  stay: '♨️',
  food: '🍱',
  sight: '📍',
};

const TAG_LABEL: Record<Tag, string> = {
  indoor: '실내',
  walk: '걷기 편함',
  view: '전망',
  food: '먹거리',
  shop: '쇼핑',
};

export function App({ today = toLocalDate(new Date()) }: { today?: string }) {
  const status = tripStatus(today, TRIP.days);
  const [dayIndex, setDayIndex] = useState(status.kind === 'during' ? status.dayIndex : 0);
  const day = TRIP.days[dayIndex]!;

  return (
    <div className="app">
      <header className="top">
        <div>
          <h1>{TRIP.title}</h1>
          <p className="sub">{TRIP.subtitle}</p>
        </div>
        <ThemeButton />
      </header>

      <Hero status={status} />

      <nav className="days" role="tablist" aria-label="여행 날짜">
        {TRIP.days.map((d, i) => (
          <button
            key={d.date}
            role="tab"
            aria-selected={i === dayIndex}
            className="day-tab"
            onClick={() => setDayIndex(i)}
          >
            <span className="day-num">{i + 1}일</span>
            <span className="day-date">{formatDay(d.date).replace(/^\d+월 /, '')}</span>
            {status.kind === 'during' && status.dayIndex === i && (
              <span className="today-dot">오늘</span>
            )}
          </button>
        ))}
      </nav>

      <main className="board" key={day.date}>
        <DayPlan day={day} index={dayIndex} />
        <Options day={day} />
      </main>

      <footer className="foot">
        초안 일정이에요. "확인 필요"는 예약하면서 시간을 맞춰 주세요.
      </footer>
    </div>
  );
}

function Hero({ status }: { status: Status }) {
  const first = TRIP.days[0]!.date;
  if (status.kind === 'before') {
    return (
      <section className="hero card">
        <p className="hero-label">출발까지</p>
        <p className="hero-big">D-{status.daysLeft}</p>
        <p className="sub">{formatDay(first)} 아침 8시 인천 출발</p>
      </section>
    );
  }
  if (status.kind === 'during') {
    return (
      <section className="hero card">
        <p className="hero-label">즐거운 여행 중</p>
        <p className="hero-big">여행 {status.dayIndex + 1}일째</p>
        <p className="sub">오늘 일정과 갈아탈 옵션을 확인해요</p>
      </section>
    );
  }
  return (
    <section className="hero card">
      <p className="hero-label">다녀왔어요</p>
      <p className="hero-big">잘 다녀왔어요</p>
      <p className="sub">엄마랑 함께한 나고야 여행</p>
    </section>
  );
}

function MapLink({ query, place }: { query: string; place: string }) {
  return (
    <a
      className="map"
      href={mapUrl(query)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${place} 지도 열기`}
    >
      <span aria-hidden="true">📍</span> 지도
    </a>
  );
}

function DayPlan({ day, index }: { day: Day; index: number }) {
  const undecided = day.plan.some((p) => !p.fixed);
  return (
    <section className="card plan rise" aria-label="일정">
      <p className="eyebrow">
        {index + 1}일 차 · {formatDay(day.date)}
      </p>
      <h2>{day.title}</h2>
      {undecided && <p className="candidate-note">코스 후보 · 아직 정하는 중</p>}
      <ol className="timeline">
        {day.plan.map((item, i) => (
          <li key={i} className="stop" style={{ animationDelay: `${i * 50}ms` }}>
            <span className="time">{item.time || '·'}</span>
            <span className="dot" aria-hidden="true">
              {item.kind ? KIND_ICON[item.kind] : '•'}
            </span>
            <span className="what">
              <span className="what-title">{item.title}</span>
              {item.note && <span className="what-note">{item.note}</span>}
              {(item.fixed || item.map) && (
                <span className="what-actions">
                  {item.fixed && <span className="chip fixed">확정</span>}
                  {item.map && <MapLink query={item.map} place={item.title} />}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Options({ day }: { day: Day }) {
  const [tag, setTag] = useState<Tag | null>(null);
  const shown = useMemo(() => optionsFor(day, tag), [day, tag]);

  if (day.options.length === 0) {
    return (
      <section className="card options rise" aria-label="갈아탈 옵션">
        <h2>갈아탈 옵션</h2>
        <p className="sub">마지막 날은 공항으로 바로 가요. 넉넉하게 출발해요.</p>
      </section>
    );
  }

  return (
    <section className="options rise" aria-label="갈아탈 옵션">
      <div className="options-head">
        <h2>갈아탈 옵션</h2>
        {day.optionsWhen && <p className="sub">{day.optionsWhen}</p>}
      </div>
      <div className="situations" aria-label="상황별로 보기">
        {SITUATIONS.map((s) => (
          <button
            key={s.tag}
            className="chip filter"
            aria-pressed={tag === s.tag}
            title={s.hint}
            onClick={() => setTag((t) => (t === s.tag ? null : s.tag))}
          >
            {s.label}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="card empty">이날은 맞는 옵션이 없어요. 다른 상황을 골라 보세요.</p>
      ) : (
        shown.map((o, i) => (
          <article key={o.id} className="card option" style={{ animationDelay: `${i * 70}ms` }}>
            <div className="option-top">
              <span className="badge" aria-label={`옵션 ${o.label}`}>
                {o.label}
              </span>
              <h3>{o.title}</h3>
            </div>
            <p className="pick">{o.pick}</p>
            <p className="detail">{o.detail}</p>
            <div className="option-foot">
              {o.access && <span className="access">🚶 {o.access}</span>}
              <MapLink query={o.map} place={o.title} />
              <span className="tags">
                {o.tags.map((t) => (
                  <span key={t} className="chip tag">
                    {TAG_LABEL[t]}
                  </span>
                ))}
              </span>
            </div>
          </article>
        ))
      )}
    </section>
  );
}

const NEXT: Record<ThemeChoice, ThemeChoice> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_LABEL: Record<ThemeChoice, string> = { system: '자동', light: '라이트', dark: '다크' };
const THEME_ICON: Record<ThemeChoice, string> = { system: '🌗', light: '☀️', dark: '🌙' };

function ThemeButton() {
  const [choice, pick] = useTheme();
  return (
    <button
      className="theme"
      aria-label={`화면 테마: ${THEME_LABEL[choice]} (눌러서 바꾸기)`}
      onClick={() => pick(NEXT[choice])}
    >
      <span aria-hidden="true">{THEME_ICON[choice]}</span> {THEME_LABEL[choice]}
    </button>
  );
}
