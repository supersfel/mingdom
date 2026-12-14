import {
  BOOKING_STEPS,
  LUGGAGE_REQUEST,
  chooseStay,
  mapUrl,
  markBooked,
  stayChoice,
  stayReach,
  picksOf,
  type StayReach,
  type Place,
  type Stay,
  type StayNight,
} from '@mingdom/trips';
import { Suspense, lazy, useState } from 'react';
import { retryAfterDeploy } from './reload-on-stale.ts';
import { Disclosure } from './trips-detail.tsx';
import { NotesPanel } from './trips-notes.tsx';
import { GoogleMapExport } from './trips-kml.tsx';
import type { TripStore } from './trip-store.ts';

const TripMap = lazy(() => retryAfterDeploy(() => import('./trip-map.tsx')));
const AREA_OF: Record<StayNight['id'], Place['area']> = { nagoya: 'nagoya', gero: 'gero' };

/** Where to sleep: candidates per night group, my choice, booked or not, and how to book. */
export function StaysView({
  store,
  stays,
}: {
  store: TripStore;
  stays: { nights: StayNight[]; list: Stay[] };
}) {
  return (
    <div className="stays">
      <GoogleMapExport places={store.places} picks={picksOf(store.course)} stays={stays.list} />
      {stays.nights.map((n) => (
        <NightGroup
          key={n.id}
          night={n}
          list={stays.list.filter((s) => s.night === n.id)}
          store={store}
        />
      ))}
      <section className="stays__how" aria-label="예약하는 법">
        <h2 className="stays__title">예약하는 법</h2>
        <ol className="stays__steps">
          {BOOKING_STEPS.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <LuggageLine />
      </section>
      <NotesPanel
        store={store}
        scope="stay"
        name="숙소 메모"
        heading="예약번호·취소 마감일 메모"
        compact
      />
    </div>
  );
}

function NightGroup({ night, list, store }: { night: StayNight; list: Stay[]; store: TripStore }) {
  const choice = stayChoice(store.course, night.id);
  const chosen = list.find((s) => s.id === choice.id);
  const [open, setOpen] = useState<string | null>(null);
  const set = (next: typeof store.course) => store.setCourse(next);
  const picks = picksOf(store.course);
  const mine = store.places.filter((p) => p.area === AREA_OF[night.id] && picks.includes(p.id));
  const reach = new Map(list.map((s) => [s.id, stayReach(s, mine)] as const));
  const handiest = [...reach].filter(([, r]) => r).sort((a, b) => a[1]!.avg - b[1]!.avg)[0]?.[0];
  return (
    <section className="stays__group" aria-label={night.label}>
      <h2 className="stays__title">{night.label}</h2>
      {chosen ? (
        <div className="stays__chosen" role="status">
          <span className={`tag ${choice.booked ? 'tag--green' : 'tag--warn'}`}>
            {choice.booked ? '예약 완료' : '예약 전'}
          </span>
          <strong>{chosen.name}</strong>
          <button
            type="button"
            className="tool-chip"
            onClick={() => set(markBooked(store.course, night.id, !choice.booked))}
          >
            {choice.booked ? '예약 취소로 표시' : '예약했어요'}
          </button>
        </div>
      ) : (
        <p className="stays__advice">{night.advice}</p>
      )}
      <StayMap
        night={night}
        list={list}
        store={store}
        chosen={choice.id}
        onSelect={(id) => setOpen(id)}
      />
      <ul className="stays__list">
        {list.map((s) => (
          <StayRow
            reach={reach.get(s.id) ?? null}
            handiest={s.id === handiest && mine.length > 1}
            pinned={!!s.coord}
            key={s.id}
            stay={s}
            chosen={s.id === choice.id}
            open={open === s.id}
            onToggle={() => setOpen(open === s.id ? null : s.id)}
            onChoose={() =>
              set(chooseStay(store.course, night.id, s.id === choice.id ? null : s.id))
            }
          />
        ))}
      </ul>
    </section>
  );
}

/** The night's hotels (🏨) with that area's candidates around them, to see what is close (사용자 2026-12-11). */
function StayMap({
  night,
  list,
  store,
  chosen,
  onSelect,
}: {
  night: StayNight;
  list: Stay[];
  store: TripStore;
  chosen: string | null;
  onSelect: (id: string) => void;
}) {
  const picks = picksOf(store.course);
  const [all, setAll] = useState(false);
  const area = store.places.filter((p) => p.area === AREA_OF[night.id] && p.coord);
  const mine = area.filter((p) => picks.includes(p.id));
  const places = all || !mine.length ? area : mine;
  const ids = new Set(list.map((s) => s.id));
  const [picked, setPicked] = useState<string | null>(null);
  const near = places.find((p) => p.id === picked);
  return (
    <div className="stays__map">
      <Suspense
        fallback={<div className="trip-pins__map trip-pins__loading">지도 불러오는 중…</div>}
      >
        <TripMap
          places={places}
          picks={picks}
          stays={list}
          chosenStay={chosen}
          selected={picked}
          label={`${night.label} 숙소 지도`}
          onSelect={(id) => {
            setPicked(id);
            if (ids.has(id)) onSelect(id);
          }}
        />
      </Suspense>
      <div className="stays__mapbar">
        <p className="places__count">
          {near
            ? near.name
            : `🏨 숙소 ${list.filter((s) => s.coord).length}곳 · ${places === mine ? `♥ 고른 곳 ${mine.length}곳` : `후보 ${places.length}곳`}`}
        </p>
        {mine.length > 0 && (
          <button
            type="button"
            className="tool-chip"
            aria-pressed={all}
            onClick={() => setAll(!all)}
          >
            {all ? '고른 곳만' : '모든 후보'}
          </button>
        )}
      </div>
    </div>
  );
}

function StayRow({
  reach,
  handiest,
  pinned,
  stay,
  chosen,
  open,
  onToggle,
  onChoose,
}: {
  reach: StayReach | null;
  handiest: boolean;
  pinned: boolean;
  stay: Stay;
  chosen: boolean;
  open: boolean;
  onToggle: () => void;
  onChoose: () => void;
}) {
  return (
    <li className={`stay ${chosen ? 'is-chosen' : ''}`}>
      <button
        type="button"
        className="stay__head"
        aria-expanded={open}
        aria-label={`${stay.name} 자세히 보기`}
        onClick={onToggle}
      >
        <span className="stay__name">
          {stay.name}
          {stay.best && <span className="tag tag--rank">추천</span>}
          {chosen && <span className="tag tag--green">내 선택</span>}
          {handiest && <span className="tag tag--green">고른 곳과 가장 가까움</span>}
          {!pinned && <span className="tag">지도 핀 없음</span>}
          {stay.coord?.approx && <span className="tag">위치 대략</span>}
        </span>
        <span className="stay__meta">
          {stay.near} · <b>{stay.price}</b>
        </span>
        {reach && (
          <span className="stay__reach">
            ♥ 고른 곳까지 평균 <b>약 {reach.avg}분</b> · 15분 안 {reach.within15}/{reach.counted}곳
          </span>
        )}
      </button>
      {open && (
        <div className="stay__body">
          <p>{stay.why}</p>
          {reach && (
            <p className="stay__access">
              가까운 순:{' '}
              {reach.nearest
                .slice(0, 4)
                .map((l) => `${l.place.name} ${l.minutes}분`)
                .join(' · ')}{' '}
              (직선거리로 어림한 값)
            </p>
          )}
          {stay.access && <p className="stay__access">{stay.access}</p>}
          <p className="stay__ja" lang="ja">
            {stay.ja}
          </p>
          <div className="stay__links">
            {stay.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noreferrer noopener">
                {l.label} ›
              </a>
            ))}
            <a href={mapUrl(stay.map)} target="_blank" rel="noreferrer noopener">
              구글맵 ›
            </a>
          </div>
          <button type="button" className="tool-chip stay__choose" onClick={onChoose}>
            {chosen ? '선택 취소' : '여기로 할래요'}
          </button>
          <p className="stay__note">
            가격은 {stay.checked} 날짜 없이 본 참고값이에요. 날짜를 넣으면 달라져요.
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
        게로 1박(1/14~15) 동안 나고야 호텔에 큰 짐을 맡아 달라는 뜻이에요.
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
