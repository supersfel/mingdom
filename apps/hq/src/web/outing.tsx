import { m } from 'motion/react';
import { Suspense, lazy, useEffect, useState, type ReactNode } from 'react';
import {
  OUTING_DATE,
  OUTING_HOME,
  OUTING_TICK,
  OUTING_VISITS,
  formatDay,
  naverPlaceUrl,
  naverReviewUrl,
  naverRouteUrl,
  outingShareText,
  orderTotal,
  parseHome,
  parseVisits,
  reservable,
  tripStatus,
  type LegMode,
  type Outing,
  type OutingStop,
  type Spot,
  type Visit,
} from '@mingdom/trips';
import { retryAfterDeploy } from './reload-on-stale.ts';
import { useWide } from './tickets.tsx';
import { showTripAddress } from './trip-address.ts';
import { useTripStore, type TripStore } from './trip-store.ts';
import { DetailHost, Disclosure } from './trips-detail.tsx';
import { NotesPanel } from './trips-notes.tsx';
import { ShareDayButton } from './trips-share.tsx';
import { Card } from './ui.tsx';

const OutingMap = lazy(() => retryAfterDeploy(() => import('./outing-map.tsx')));

const onAndroid = () => /Android/i.test(navigator.userAgent);

/** The day the user picked for this outing, if any. */
function pickedDate(store: TripStore): string | null {
  const saved = store.entries.find((e) => e.scope === OUTING_DATE)?.body ?? '';
  return /^\d{4}-\d{2}-\d{2}$/.test(saved) ? saved : null;
}

/** The outing in the trip list: how far off its day is, and behind the trips once it is over (#1124). */
export function OutingCard({
  outing,
  today,
  onOpen,
}: {
  outing: Outing;
  today: string;
  onOpen: () => void;
}) {
  const store = useTripStore(outing.id);
  const date = pickedDate(store);
  const past = !!date && date < today;
  const starts = `${outing.stops[0]!.time}부터`;
  // "Not picked" is only said once the server has answered.
  const status = date ? dayText(today, date) : store.status === 'ready' ? '날짜 미정' : starts;
  return (
    <Card
      className={`trip-card ${past ? 'is-past is-last' : ''}`}
      label={`${outing.title} 열기`}
      onClick={onOpen}
    >
      <div className="trip-card__head">
        <span className="trip-card__emoji" aria-hidden>
          {outing.emoji}
        </span>
        <div className="trip-card__text">
          <p className="trip-card__title">{outing.title}</p>
          <p className="trip-card__sub">{outing.subtitle}</p>
        </div>
      </div>
      <p className="trip-card__status">{status}</p>
      {status !== starts && (
        <p className="trip-card__dates">
          {date && !past ? `${formatDay(date)} · ${starts}` : date ? formatDay(date) : starts}
        </p>
      )}
      <p className="trip-card__dates">
        {outing.stops.map((s) => s.name.split(' (')[0]).join(' → ')}
      </p>
    </Card>
  );
}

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
  const visits = parseVisits(store.entries.find((e) => e.scope === OUTING_VISITS)?.body);
  const date = pickedDate(store);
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
        <DatePick store={store} date={date ?? ''} />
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
          {visits?.note && <p className="outing-note">{visits.note}</p>}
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
                visit={visits?.stops[s.id]}
                booked={!!tickOf(store, s.id, 'booked')}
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
                visit={visits?.stops[stop.id]}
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
  visit,
  booked,
  n,
  open,
  onOpen,
  next,
  leg,
}: {
  stop: OutingStop;
  visit: Visit | undefined;
  booked: boolean;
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
              {stop.icon} {visit?.order[0]?.name ?? stop.menus[0]!.name}
            </span>
            {visit && (
              <span className="outing-stop__tags">
                <span className="tag">{visit.offer}</span>
                {visit.window && (
                  <span className={`tag ${booked ? 'tag--green' : 'tag--warn'}`}>
                    {booked ? '예약함' : '예약 전'}
                  </span>
                )}
              </span>
            )}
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

const tickOf = (store: TripStore, stopId: string, what: string) =>
  store.entries.find((e) => e.scope === OUTING_TICK && e.body === `${stopId}:${what}`);

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

/** The order that fits what is offered, the reservation and the photos to take (#1006). */
function VisitCard({ stop, visit, store }: { stop: OutingStop; visit: Visit; store: TripStore }) {
  const [error, setError] = useState<string | null>(null);
  const total = orderTotal(visit.order);
  const left = visit.credit === undefined ? null : visit.credit - total;
  const tick = (what: string, label: string) => (
    <Tick
      key={what}
      label={label}
      entry={tickOf(store, stop.id, what)}
      store={store}
      body={`${stop.id}:${what}`}
      onResult={setError}
    />
  );
  return (
    <>
      <section className="outing-menus" aria-label="이렇게 주문해요">
        <h4>이렇게 주문해요 · {visit.offer}</h4>
        <ul>
          {visit.order.map((o) => (
            <li key={o.name}>
              <b>{o.name}</b>
              <span className="outing-menus__price">
                {o.price === undefined ? '매장 확인' : won(o.price)}
              </span>
              <small>{o.why}</small>
            </li>
          ))}
        </ul>
        {left !== null && (
          <p className={`outing-total ${left < 0 ? 'is-over' : ''}`}>
            합계 {won(total)} ·{' '}
            {left < 0 ? `${won(-left)} 넘어요` : left ? `${won(left)} 남아요` : '딱 맞아요'}
          </p>
        )}
        {visit.tip && <p className="outing-menus__tip">💡 {visit.tip}</p>}
      </section>
      <section className="outing-ticks" aria-label="챙길 것">
        {visit.window && (
          <>
            <h4>예약</h4>
            <p>
              {visit.window[0]}–{visit.window[1]} 사이에 예약할 수 있어요.
              {!reservable(visit.window, stop.time) && (
                <strong className="outing-late"> {stop.time}은 예약할 수 없는 시간이에요.</strong>
              )}
            </p>
            {tick('booked', '예약했어요')}
          </>
        )}
        {visit.shots.length > 0 && <h4>찍을 사진</h4>}
        {visit.shots.map((s) => tick(s, s))}
        {error && (
          <p className="outing-date__error" role="alert">
            체크를 저장 못 했어요 · {error}
          </p>
        )}
      </section>
    </>
  );
}

/** One checkbox kept as its own entry: quick taps and two phones never overwrite each other. */
function Tick({
  label,
  entry,
  store,
  body,
  onResult,
}: {
  label: string;
  entry: { id: string } | undefined;
  store: TripStore;
  body: string;
  onResult: (error: string | null) => void;
}) {
  // What was tapped, shown at once; null when the saved state is what counts.
  const [wish, setWish] = useState<boolean | null>(null);
  const change = async (on: boolean) => {
    if (wish !== null) return;
    setWish(on);
    onResult(
      on
        ? await store.add({ kind: 'note', scope: OUTING_TICK, body })
        : entry
          ? await store.remove(entry.id)
          : null,
    );
    setWish(null);
  };
  return (
    <label className="outing-tick">
      <input
        type="checkbox"
        checked={wish ?? !!entry}
        disabled={store.status === 'loading'}
        onChange={(e) => void change(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

function StopDetail({
  stop,
  visit,
  from,
  mode,
  checked,
  store,
  titleId,
}: {
  stop: OutingStop;
  visit: Visit | undefined;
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
      {visit ? (
        <VisitCard stop={stop} visit={visit} store={store} />
      ) : (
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
      )}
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
