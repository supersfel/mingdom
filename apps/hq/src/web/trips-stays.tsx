import {
  BOOKING_STEPS,
  LUGGAGE_REQUEST,
  chooseStay,
  mapUrl,
  picksOf,
  routeUrl,
  stayChoice,
  stayReach,
  staysFor,
  travelLeg,
  placeStatus,
  type Place,
  type Stay,
  type TripBooking,
  type BookingView,
  type StayNight,
  type StayReach,
} from '@mingdom/trips';
import { Suspense, lazy, useState } from 'react';
import { retryAfterDeploy } from './reload-on-stale.ts';
import { PIN_LEGEND } from './trip-map-legend.ts';
import { Disclosure } from './trips-detail.tsx';
import { NotesPanel } from './trips-notes.tsx';
import { BookedCard, BookingPaste, useBookings } from './trips-booking.tsx';
import type { TripStore } from './trip-store.ts';

const TripMap = lazy(() => retryAfterDeploy(() => import('./trip-map.tsx')));

const AREA_OF: Record<StayNight['id'], Place['area']> = {
  nagoya: 'nagoya',
  gero: 'gero',
  last: 'nagoya',
};

/**
 * Where to sleep (사용자 2026-12-14: "구글 지도에 핀 찍어서", "가독성"): per night group, a real Google
 * map with the hotel and my ♥ places, then plain hotel cards. Tap a card to see it on the map.
 */
export function StaysView({
  store,
  stays,
  bookings = [],
}: {
  store: TripStore;
  stays: { nights: StayNight[]; list: Stay[] };
  bookings?: TripBooking[];
}) {
  const views = useBookings(store, bookings);
  const hasNotes = store.entries.some((e) => e.scope === 'stay');
  return (
    <div className="stays">
      {stays.nights.map((n) => (
        <NightGroup
          key={n.id}
          night={n}
          list={staysFor(stays.list, n.id)}
          store={store}
          booked={views.find((v) => v.night === n.id)}
          known={bookings.find((k) => k.night === n.id)}
        />
      ))}
      <section className="stays__how" aria-label="예약하는 법">
        <Disclosure label="예약하는 법">
          <ol className="stays__steps">
            {BOOKING_STEPS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </Disclosure>
        <LuggageLine />
      </section>
      {hasNotes && (
        <NotesPanel store={store} scope="stay" name="숙소 메모" heading="숙소 메모" compact />
      )}
    </div>
  );
}

/**
 * One night group. Booked: just the booking (사용자 2026-12-14: 예약한 건 알아서), the map and the
 * other hotels folded under one row. Not booked yet: advice, the map and the candidates.
 */
function NightGroup({
  night,
  list,
  store,
  booked,
  known,
}: {
  night: StayNight;
  list: Stay[];
  store: TripStore;
  booked: BookingView | undefined;
  known: TripBooking | undefined;
}) {
  const choice = stayChoice(store.course, night.id);
  const set = (next: typeof store.course) => store.setCourse(next);
  const picks = picksOf(store.course);
  const mine = store.places.filter((p) => p.area === AREA_OF[night.id] && picks.includes(p.id));
  const reach = new Map(list.map((s) => [s.id, stayReach(s, mine)] as const));
  const handiest = [...reach].filter(([, r]) => r).sort((a, b) => a[1]!.avg - b[1]!.avg)[0]?.[0];
  const best = list.find((s) => s.best?.includes(night.id));
  const bookedStay = list.find((s) => s.id === booked?.stayId);
  const [shown, setShown] = useState<string | null>(null);
  const onMap =
    list.find((s) => s.id === shown) ?? bookedStay ?? list.find((s) => s.id === choice.id) ?? best;
  const chosen = list.find((s) => s.id === choice.id);
  const [others, setOthers] = useState(false);
  const body = (
    <>
      {onMap && (
        <StayAreaMap
          night={night}
          list={list}
          stay={onMap}
          store={store}
          mine={mine}
          reach={reach.get(onMap.id) ?? null}
          onHotel={setShown}
        />
      )}
      <ul className="stays__list">
        {list.map((s) => (
          <StayCard
            key={s.id}
            stay={s}
            reach={reach.get(s.id) ?? null}
            best={!booked && s.id === best?.id}
            handiest={s.id === handiest && mine.length > 1}
            chosen={booked ? s.id === booked.stayId : s.id === choice.id}
            onMap={s.id === onMap?.id}
            onShow={() => setShown(s.id)}
            onChoose={
              booked
                ? null
                : () => set(chooseStay(store.course, night.id, s.id === choice.id ? null : s.id))
            }
          />
        ))}
      </ul>
    </>
  );
  return (
    <section className="stays__group" aria-label={night.label}>
      <header className="stays__head">
        <h2 className="stays__title">{night.label}</h2>
        {booked ? (
          <BookedCard b={booked} store={store} stay={bookedStay} known={known} />
        ) : (
          <>
            <p className="stays__advice">{night.advice}</p>
            {chosen && (
              <p className="stays__chosen" role="status">
                <span className="tag tag--warn">고른 곳</span>
                <strong>{chosen.name}</strong>
              </p>
            )}
            <BookingPaste
              store={store}
              stays={list}
              night={night.id}
              preset={chosen?.id}
              label="예약했어요 · 예약 내용 넣기"
            />
          </>
        )}
      </header>
      {booked ? (
        others ? (
          body
        ) : (
          <button type="button" className="stays__more" onClick={() => setOthers(true)}>
            지도 · 다른 숙소 {list.length - (bookedStay ? 1 : 0)}곳 보기
          </button>
        )
      ) : (
        body
      )}
    </section>
  );
}

/**
 * The area on one map (사용자 2026-12-14 "근처 여행지도 다 찍고 한글로, 설명이 있어야 지도만 봐도 분석"):
 * every hotel for the night group and every nearby place as a Korean-named chip. Tap a place to read
 * what it is and how far it is from the hotel on the map; tap a hotel to switch to it.
 */
function StayAreaMap({
  night,
  list,
  stay,
  store,
  mine,
  reach,
  onHotel,
}: {
  night: StayNight;
  list: Stay[];
  stay: Stay;
  store: TripStore;
  mine: Place[];
  reach: StayReach | null;
  onHotel: (id: string) => void;
}) {
  const picks = picksOf(store.course);
  const area = store.places.filter((p) => p.area === AREA_OF[night.id] && p.coord);
  const hotels = new Set(list.map((s) => s.id));
  const [picked, setPicked] = useState<string | null>(null);
  const place = area.find((p) => p.id === picked);
  const from = stay.coord ? ({ coord: stay.coord } as Place) : null;
  const rest = reach ? reach.nearest.map((l) => l.place).slice(0, 9) : mine.slice(0, 9);
  return (
    <div className="stays__map">
      <Suspense
        fallback={<div className="trip-pins__map trip-pins__loading">지도 불러오는 중…</div>}
      >
        <TripMap
          places={area}
          picks={picks}
          stays={list}
          chosenStay={stay.id}
          selected={picked ?? stay.id}
          label={`${night.label} 지도`}
          onSelect={(id) => {
            if (hotels.has(id)) {
              setPicked(null);
              onHotel(id);
            } else setPicked(id);
          }}
        />
      </Suspense>
      <ul className="map-legend" aria-label="지도 표시">
        {PIN_LEGEND.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      {place ? (
        <article className="map-card" aria-label={`${place.name} 설명`}>
          <h3>
            {place.name}
            {picks.includes(place.id) && <span className="tag tag--green">♥ 고른 곳</span>}
          </h3>
          <p>{place.blurb}</p>
          <p className="map-card__meta">
            {from && `${stay.short}에서 약 ${travelLeg(from, place).minutes}분 · `}
            {place.hours ?? '영업시간 확인 전'}
            {placeStatus(place, night.nights[0]!).kind === 'closed' && ' · 그날 휴관'}
          </p>
          <a href={mapUrl(place.map)} target="_blank" rel="noreferrer noopener">
            구글맵에서 보기 ›
          </a>
        </article>
      ) : (
        <p className="map-card__hint">
          핀을 누르면 설명이 나와요. 🏨 숙소를 누르면 그 숙소 기준으로 바뀌어요.{' '}
          <a
            href={rest.length ? routeUrl([{ map: stay.map }, ...rest]) : mapUrl(stay.map)}
            target="_blank"
            rel="noreferrer noopener"
          >
            구글맵 앱에서 열기 ›
          </a>
        </p>
      )}
    </div>
  );
}

function StayCard({
  stay,
  reach,
  best,
  handiest,
  chosen,
  onMap,
  onShow,
  onChoose,
}: {
  stay: Stay;
  reach: StayReach | null;
  best: boolean;
  handiest: boolean;
  chosen: boolean;
  onMap: boolean;
  onShow: () => void;
  /** null when the night is booked: nothing to choose. */
  onChoose: (() => void) | null;
}) {
  return (
    <li className={`stay ${onMap ? 'is-on' : ''} ${chosen ? 'is-chosen' : ''}`}>
      <button
        type="button"
        className="stay__head"
        aria-pressed={onMap}
        aria-label={`${stay.name} 지도에서 보기`}
        onClick={onShow}
      >
        <span className="stay__name">
          {stay.name}
          {chosen ? (
            <span className="tag tag--green">{onChoose ? '고른 곳' : '예약한 곳'}</span>
          ) : (
            best && <span className="tag tag--rank">추천</span>
          )}
        </span>
        <span className="stay__price">{stay.price}</span>
        <span className="stay__meta">{stay.near}</span>
        {reach && (
          <span className="stay__reach">
            ♥ 고른 곳까지 평균 <b>약 {reach.avg}분</b>
            {handiest && ' · 가장 가까워요'}
          </span>
        )}
      </button>
      {onMap && (
        <div className="stay__body">
          <p>{stay.why}</p>
          {stay.access && <p className="stay__access">{stay.access}</p>}
          <div className="stay__links">
            {stay.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer noopener">
                {l.label} ›
              </a>
            ))}
          </div>
          {onChoose && (
            <button type="button" className="tool-chip stay__choose" onClick={onChoose}>
              {chosen ? '고르기 취소' : '여기로 할래요'}
            </button>
          )}
          <p className="stay__note">
            가격은 {stay.checked} 날짜 없이 본 참고값이에요. 이동시간은 직선거리로 어림했어요.
          </p>
        </div>
      )}
    </li>
  );
}

function LuggageLine() {
  const [copied, setCopied] = useState(false);
  return (
    <Disclosure label="🧳 짐 보관 요청 일본어 문장">
      <p className="stay__ja" lang="ja">
        {LUGGAGE_REQUEST}
      </p>
      <p className="stay__note">
        1/14 체크아웃 뒤 1/15 오후까지 큰 짐을 맡아 달라는 뜻이에요. 첫 2박 호텔에 보내세요.
      </p>
      <button
        type="button"
        className="tool-chip"
        onClick={() =>
          void navigator.clipboard?.writeText(LUGGAGE_REQUEST).then(
            () => setCopied(true),
            () => setCopied(false),
          )
        }
      >
        {copied ? '복사했어요' : '문장 복사'}
      </button>
    </Disclosure>
  );
}
