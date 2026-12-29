import { m } from 'motion/react';
import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import {
  OUTING_DATE,
  OUTING_HOME,
  formatDay,
  naverPlaceUrl,
  naverReviewUrl,
  naverRouteUrl,
  outingShareText,
  parseHome,
  tripStatus,
  type LegMode,
  type Outing,
  type OutingStop,
  type Spot,
} from '@mingdom/trips';
import { retryAfterDeploy } from './reload-on-stale.ts';
import { useWide } from './tickets.tsx';
import { showTripAddress } from './trip-address.ts';
import { useTripStore, type TripStore } from './trip-store.ts';
import { DetailHost, Disclosure } from './trips-detail.tsx';
import { NotesPanel } from './trips-notes.tsx';
import { ShareDayButton } from './trips-share.tsx';

const OutingMap = lazy(() => retryAfterDeploy(() => import('./outing-map.tsx')));

const onAndroid = () => /Android/i.test(navigator.userAgent);

/** A day out with a settled course (#1002): home → places → home, every link to Naver Map. */
export function OutingView({
  outing,
  today,
  onBack,
}: {
  outing: Outing;
  today: string;
  onBack: () => void;
}) {
  const store = useTripStore(outing.id);
  const wide = useWide();
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => showTripAddress({ id: outing.id, view: 'plan', day: 0 }), [outing.id]);

  const { stops, legs } = outing;
  const home = parseHome(store.entries.find((e) => e.scope === OUTING_HOME)?.body);
  const savedDate = store.entries.find((e) => e.scope === OUTING_DATE)?.body ?? '';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(savedDate) ? savedDate : null;
  const selected = picked ?? (wide ? stops[0]!.id : null);
  const at = stops.findIndex((s) => s.id === selected);
  const stop = stops[at];
  const toggle = (id: string) => setPicked(selected === id && !wide ? null : id);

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
          <h1>{outing.title}</h1>
          <p className="trip__range">{date ? formatDay(date) : '날짜를 골라 주세요'}</p>
        </div>
        {date && <p className="trip__status">{dayText(today, date)}</p>}
      </header>

      <div className="outing-tools">
        <DatePick store={store} date={savedDate} />
        <ShareDayButton text={() => outingShareText(outing, date)} />
      </div>

      <div className="trip-split">
        <section className="outing" aria-label="하루 코스">
          <Suspense
            fallback={
              <div className="trip-pins__map outing-map trip-pins__loading">지도 불러오는 중…</div>
            }
          >
            <OutingMap stops={stops} selected={selected} onSelect={setPicked} />
          </Suspense>
          <ol className="outing-list" aria-label="코스">
            {home ? (
              <>
                <HomeRow time={home.go.leave} name={home.name} what="출발" />
                <Leg from={home} to={stops[0]!} mode="transit" text={home.go.text} />
              </>
            ) : (
              store.status !== 'loading' && (
                <li className="outing-nohome">
                  집 위치를 아직 못 불러왔어요. 연결되면 집에서 가는 길도 나와요.
                </li>
              )
            )}
            {stops.map((s, i) => (
              <StopRows
                key={s.id}
                stop={s}
                n={i + 1}
                open={selected === s.id}
                onOpen={() => toggle(s.id)}
                next={stops[i + 1]}
                leg={legs[i]}
              />
            ))}
            {home && (
              <>
                <Leg from={stops.at(-1)!} to={home} mode="transit" text={home.back.text} />
                <HomeRow
                  time={arrival(home.back.leave, home.back.minutes)}
                  name={home.name}
                  what="도착"
                />
              </>
            )}
          </ol>
          <p className="outing-foot">
            이동 시간은 {outing.checked} 저녁 네이버 길찾기 기준이에요. 지도 점선은 순서만 보여
            줘요.
          </p>
          <NotesPanel store={store} scope="trip" name="메모" heading="📝 메모" compact />
        </section>
        <DetailHost
          open={!!stop}
          onClose={() => setPicked(null)}
          render={(titleId) =>
            stop && (
              <StopDetail
                key={stop.id}
                stop={stop}
                from={at > 0 ? stops[at - 1] : (home ?? undefined)}
                mode={at > 0 ? legs[at - 1]!.mode : 'transit'}
                checked={outing.checked}
                store={store}
                titleId={titleId}
              />
            )
          }
        />
      </div>
    </div>
  );
}

function dayText(today: string, date: string): string {
  const s = tripStatus(today, [{ date }]);
  return s.kind === 'before' ? `D-${s.daysLeft}` : s.kind === 'during' ? '오늘' : '다녀왔어요';
}

/** "약 23:40": leave time plus the ride, wrapping past midnight. */
function arrival(leave: string, minutes: number): string {
  const [h, min] = leave.split(':').map(Number);
  const t = (h! * 60 + min! + minutes) % (24 * 60);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

function DatePick({ store, date }: { store: TripStore; date: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async (value: string) => {
    if (!value || value === date) return;
    setBusy(true);
    const had = store.entries.find((e) => e.scope === OUTING_DATE);
    setError(
      had
        ? await store.update(had.id, { body: value })
        : await store.add({ kind: 'note', scope: OUTING_DATE, body: value }),
    );
    setBusy(false);
  };
  return (
    <div className="outing-date">
      <label>
        <span>가는 날</span>
        <input
          type="date"
          value={date}
          // Until the saved one is here, a pick could add a second date beside it.
          disabled={busy || store.status === 'loading'}
          onChange={(e) => void save(e.target.value)}
        />
      </label>
      {error && (
        <p className="outing-date__error" role="alert">
          날짜를 저장 못 했어요 · {error}
        </p>
      )}
    </div>
  );
}

function HomeRow({ time, name, what }: { time: string; name: string; what: string }) {
  return (
    <li className="outing-home">
      <span className="outing-time">{time}</span>
      <span aria-hidden>🏠</span>
      <span>
        <strong>{name}</strong> {what}
      </span>
    </li>
  );
}

function RouteLink({
  from,
  to,
  mode,
  className,
  children,
}: {
  from: Spot;
  to: Spot;
  mode: LegMode;
  className: string;
  children: ReactNode;
}) {
  const android = onAndroid();
  return (
    <a
      className={className}
      href={naverRouteUrl(from, to, mode, android)}
      // The app opens by itself on Android; a new tab there would stay behind empty.
      {...(android ? {} : { target: '_blank' })}
      rel="noreferrer"
      aria-label={`${from.name} → ${to.name} 네이버 길찾기`}
    >
      {children}
    </a>
  );
}

function Leg({ from, to, mode, text }: { from: Spot; to: Spot; mode: LegMode; text: string }) {
  return (
    <li className="outing-leg">
      <RouteLink from={from} to={to} mode={mode} className="outing-leg__link">
        <span aria-hidden>{mode === 'walk' ? '🚶' : '🚌'}</span>
        <span className="outing-leg__text">{text}</span>
        <span className="outing-leg__go">길찾기 ›</span>
      </RouteLink>
    </li>
  );
}

function StopRows({
  stop,
  n,
  open,
  onOpen,
  next,
  leg,
}: {
  stop: OutingStop;
  n: number;
  open: boolean;
  onOpen: () => void;
  next: OutingStop | undefined;
  leg: Outing['legs'][number] | undefined;
}) {
  return (
    <>
      <li>
        <button
          type="button"
          className={`outing-stop ${open ? 'is-open' : ''}`}
          aria-expanded={open}
          aria-label={`${stop.name} 자세히 보기`}
          onClick={onOpen}
        >
          <img
            src={stop.photo}
            width={72}
            height={72}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
          />
          <span className="outing-stop__text">
            <span className="outing-stop__time">
              <b className="outing-num">{n}</b> {stop.time}
            </span>
            <strong>{stop.name}</strong>
            <span className="outing-stop__menu">
              {stop.icon} {stop.menus[0]!.name}
            </span>
          </span>
          <span className="outing-stop__more" aria-hidden>
            ›
          </span>
        </button>
      </li>
      {next && leg && <Leg from={stop} to={next} mode={leg.mode} text={leg.text} />}
    </>
  );
}

function StopDetail({
  stop,
  from,
  mode,
  checked,
  store,
  titleId,
}: {
  stop: OutingStop;
  from: Spot | undefined;
  mode: LegMode;
  checked: string;
  store: TripStore;
  titleId?: string | undefined;
}) {
  const memos = store.entries.filter((e) => e.scope === stop.id).length;
  return (
    <article className="pd" aria-label={stop.name}>
      <figure className="place__photo">
        <img
          src={stop.photo}
          width={640}
          height={380}
          alt={`${stop.name} 사진`}
          decoding="async"
          referrerPolicy="no-referrer"
        />
        <figcaption>
          <a href={naverPlaceUrl(stop)} target="_blank" rel="noreferrer">
            사진: 가게가 네이버지도에 올린 사진
          </a>
        </figcaption>
      </figure>
      <div>
        <h3 className="pd__name" id={titleId}>
          {stop.name}
        </h3>
        <div className="pd__tags">
          <span className="tag">
            {stop.icon} {stop.kind}
          </span>
          <span className="tag">
            {stop.time}–{stop.until}
          </span>
        </div>
      </div>
      <p className="pd__blurb">{stop.blurb}</p>
      <section className="outing-menus" aria-label="추천 메뉴">
        <h4>추천 메뉴</h4>
        <ul>
          {stop.menus.map((menu) => (
            <li key={menu.name}>
              <b>{menu.name}</b>
              <span className="outing-menus__price">{menu.price}</span>
              <small>{menu.why}</small>
            </li>
          ))}
        </ul>
        <p className="outing-menus__tip">💡 {stop.tip}</p>
      </section>
      <div className="pd__links">
        {from && (
          <RouteLink from={from} to={stop} mode={mode} className="outing-primary">
            여기로 길찾기
          </RouteLink>
        )}
        <a href={naverPlaceUrl(stop)} target="_blank" rel="noreferrer">
          📍 네이버지도
        </a>
        {stop.booking && (
          <a href={stop.booking.url} target="_blank" rel="noreferrer">
            {stop.booking.label}
          </a>
        )}
        {stop.phone && <a href={`tel:${stop.phone}`}>전화</a>}
        <a href={naverReviewUrl(stop)} target="_blank" rel="noreferrer">
          블로그 후기
        </a>
      </div>
      <dl className="pd__facts">
        <dt>영업</dt>
        <dd>{stop.hours}</dd>
        <dt>주소</dt>
        <dd>{stop.address}</dd>
        <dt>가는 법</dt>
        <dd>{stop.access}</dd>
        {stop.note && (
          <>
            <dt>참고</dt>
            <dd>{stop.note}</dd>
          </>
        )}
      </dl>
      <p className="place__checked">
        네이버지도에서 {checked} 확인 · 가격과 영업시간은 바뀔 수 있어요
      </p>
      <Disclosure
        label={`📝 메모${memos ? ` ${memos}` : ''}`}
        name={`${stop.name} 메모`}
        open={memos > 0}
      >
        <NotesPanel store={store} scope={stop.id} name={`${stop.name} 메모 목록`} />
      </Disclosure>
    </article>
  );
}
