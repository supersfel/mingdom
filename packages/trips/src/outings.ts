import { blogUrl } from './places.ts';
import { formatDay } from './plan.ts';

/**
 * A day out in Korea with a settled course (#1002): no candidates to pick, Korean prices, and every
 * map link goes to Naver Map. This repo is public, so where home is (and the ways there and back,
 * which name the nearest station) is never written here: it is saved behind the login (D1).
 */
export interface Spot {
  name: string;
  lat: number;
  lng: number;
  /** Naver Map place id. */
  placeId: string;
}

export interface OutingStop extends Spot {
  id: string;
  /** Arrive and leave, "HH:MM". Arrival is the user's; leaving is my estimate. */
  time: string;
  until: string;
  icon: string;
  kind: string;
  blurb: string;
  /** What to order. `why` says what the pick rests on. */
  menus: { name: string; price: string; why: string }[];
  /** How to order given the rest of the day: my suggestion. */
  tip: string;
  hours: string;
  address: string;
  phone?: string;
  access: string;
  note?: string;
  /** The photo the shop itself put on Naver Map, shown from there with a credit (never copied). */
  photo: string;
  booking?: { label: string; url: string };
  /** Which side of its map pin the name goes, so close neighbours do not cover each other. */
  labelSide?: 'left' | 'right';
}

export type LegMode = 'walk' | 'transit';
export interface OutingLeg {
  mode: LegMode;
  minutes: number;
  text: string;
}

export interface Outing {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  stops: OutingStop[];
  /** legs[i] goes from stops[i] to stops[i + 1]. */
  legs: OutingLeg[];
  /** YYYY-MM-DD the facts were read on Naver Map. */
  checked: string;
}

/** Entry scopes that hold this outing's own settings, beside the notes. */
export const OUTING_HOME = 'outing:home';
export const OUTING_DATE = 'outing:date';

export interface HomeWay {
  leave: string;
  minutes: number;
  text: string;
}
export interface OutingHome extends Spot {
  go: HomeWay;
  back: HomeWay;
}

const isWay = (v: unknown): v is HomeWay => {
  const w = v as Partial<HomeWay> | null;
  return (
    !!w &&
    typeof w === 'object' &&
    /^\d{2}:\d{2}$/.test(String(w.leave)) &&
    Number.isFinite(w.minutes) &&
    typeof w.text === 'string'
  );
};

/** Home as saved in an entry's body, or null when missing or broken. */
export function parseHome(body: string | undefined): OutingHome | null {
  if (!body) return null;
  try {
    const h = JSON.parse(body) as Partial<OutingHome> | null;
    if (!h || typeof h !== 'object') return null;
    return typeof h.name === 'string' &&
      Number.isFinite(h.lat) &&
      Number.isFinite(h.lng) &&
      typeof h.placeId === 'string' &&
      isWay(h.go) &&
      isWay(h.back)
      ? (h as OutingHome)
      : null;
  } catch {
    return null;
  }
}

/**
 * What a visit comes with, place by place (#1006): what is offered, when it can be reserved and an
 * order that fits. These are the user's own arrangements, so like home they live only in D1.
 */
export interface Visit {
  offer: string;
  /** Won the offer covers; absent when it is a set menu instead of an amount. */
  credit?: number;
  /** First and last time that can be reserved, "HH:MM". */
  window?: [string, string];
  /** `price` is missing when the shop does not publish one. */
  order: { name: string; price?: number; why: string }[];
  tip: string;
  /** Photos to take there. */
  shots: string[];
}
export interface VisitPlan {
  note: string;
  stops: Record<string, Visit>;
}
export const OUTING_VISITS = 'outing:visits';
/** One entry per tick, its body "<stop id>:<what>". */
export const OUTING_TICK = 'outing:tick';

const isClock = (v: unknown) => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v);
const isVisit = (v: unknown): v is Visit => {
  const x = v as Partial<Visit> | null;
  return (
    !!x &&
    typeof x === 'object' &&
    typeof x.offer === 'string' &&
    typeof x.tip === 'string' &&
    (x.credit === undefined || Number.isFinite(x.credit)) &&
    (x.window === undefined ||
      (Array.isArray(x.window) && x.window.length === 2 && x.window.every(isClock))) &&
    Array.isArray(x.order) &&
    x.order.every(
      (o) =>
        !!o &&
        typeof o.name === 'string' &&
        typeof o.why === 'string' &&
        (o.price === undefined || Number.isFinite(o.price)),
    ) &&
    Array.isArray(x.shots) &&
    x.shots.every((s) => typeof s === 'string')
  );
};

/** The saved plan; a broken place is left out rather than taking the rest with it. */
export function parseVisits(body: string | undefined): VisitPlan | null {
  if (!body) return null;
  try {
    const p = JSON.parse(body) as Partial<VisitPlan> | null;
    if (!p || typeof p !== 'object' || !p.stops || typeof p.stops !== 'object') return null;
    return {
      note: typeof p.note === 'string' ? p.note : '',
      stops: Object.fromEntries(Object.entries(p.stops).filter(([, v]) => isVisit(v))),
    };
  } catch {
    return null;
  }
}

export const orderTotal = (order: Visit['order']) =>
  order.reduce((sum, o) => sum + (o.price ?? 0), 0);

export const reservable = ([from, to]: readonly [string, string], time: string) =>
  time >= from && time <= to;

export const naverPlaceUrl = (spot: Pick<Spot, 'placeId'>) =>
  `https://map.naver.com/p/entry/place/${spot.placeId}`;

export const naverReviewUrl = (stop: Pick<Spot, 'name'>) => blogUrl(`${stop.name} 후기`);

/** Naver Map's web page takes Web Mercator metres (EPSG:3857), not degrees. */
function webSpot({ name, lat, lng, placeId }: Spot): string {
  const half = 20037508.34;
  const x = (lng * half) / 180;
  const y = (Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / Math.PI) * half;
  return `${x.toFixed(7)},${y.toFixed(7)},${encodeURIComponent(name)},${placeId},PLACE_POI`;
}

/**
 * Naver Map directions. On Android the web page does not hand over to the app by itself, so the
 * app's own URL scheme is used, falling back to the web page when the app is missing.
 */
export function naverRouteUrl(from: Spot, to: Spot, mode: LegMode, android = false): string {
  const web = `https://map.naver.com/p/directions/${webSpot(from)}/${webSpot(to)}/-/${mode}`;
  if (!android) return web;
  const q = [
    `slat=${from.lat}&slng=${from.lng}&sname=${encodeURIComponent(from.name)}`,
    `dlat=${to.lat}&dlng=${to.lng}&dname=${encodeURIComponent(to.name)}`,
    'appname=mingdom-hq',
  ].join('&');
  return (
    `intent://route/${mode === 'walk' ? 'walk' : 'public'}?${q}` +
    '#Intent;scheme=nmap;action=android.intent.action.VIEW;' +
    'category=android.intent.category.BROWSABLE;package=com.nhn.android.nmap;' +
    `S.browser_fallback_url=${encodeURIComponent(web)};end`
  );
}

/** The course as text for a chat. Leaves home out: it may go to other people. */
export function outingShareText(outing: Outing, date: string | null): string {
  return [
    `[${outing.title}]${date ? ` ${formatDay(date)}` : ''}`,
    ...outing.stops.flatMap((s) => [
      '',
      `${s.time} ${s.name}`,
      `추천: ${s.menus.map((m) => m.name).join(', ')}`,
      naverPlaceUrl(s),
    ]),
  ].join('\n');
}

const shopPhoto = (path: string) =>
  `https://search.pstatic.net/common/?autoRotate=true&quality=100&type=f640_380&src=${encodeURIComponent(`https://ldb-phinf.pstatic.net/${path}`)}`;

/** 코스와 시각은 사용자가 정함 (2026-12-29). 가게 정보·이동 시간은 네이버지도에서 같은 날 확인. */
export const HONGDAE_DAY: Outing = {
  id: 'hongdae-day',
  emoji: '🍻',
  title: '홍대 당일치기',
  subtitle: '합정 · 연남 · 망원 4곳',
  checked: '2026-12-29',
  stops: [
    {
      id: '23platter',
      name: '23플래터',
      placeId: '1637809662',
      lat: 37.5504806,
      lng: 126.9193937,
      time: '13:00',
      until: '14:20',
      icon: '🍕',
      kind: '점심 · 양식',
      blurb: '파스타와 피자가 대부분 만 원대인 합정 양식집이에요.',
      menus: [
        {
          name: '23로제파스타',
          price: '14,000원',
          why: '가게 대표 메뉴. 수란을 비벼 먹어요',
        },
        {
          name: '크림 빠네 파스타',
          price: '16,000원',
          why: '가게 대표 메뉴. 후기에도 빠네 얘기가 많아요',
        },
        {
          name: '쉬림프스테이크피자',
          price: '17,000원',
          why: '가게가 인기 1등 피자로 소개해요',
        },
      ],
      tip: '둘이면 로제파스타 하나에 피자 하나가 무난해요. 평일이면 14시까지 만 원 점심 메뉴도 있어요.',
      hours: '매일 12:00–20:30 (마지막 주문 20:00)',
      address: '서울 마포구 잔다리로3안길 36 1층',
      phone: '0507-1340-5417',
      access: '합정역 3번 출구에서 387m',
      note: '재료가 떨어지면 일찍 닫을 수 있대요.',
      photo: shopPhoto('20260927_78/17904419568480EvJA_JPEG/67342.jpg'),
      booking: { label: '캐치테이블', url: 'https://app.catchtable.co.kr/ct/shop/23platter' },
      labelSide: 'left',
    },
    {
      id: 'cruncrun',
      name: '크랑크랑',
      placeId: '2019921260',
      lat: 37.5503101,
      lng: 126.9199857,
      time: '14:30',
      until: '16:35',
      icon: '☕',
      kind: '카페 · 샌드위치',
      blurb: '2층과 3층을 쓰는 넓은 카페예요. 후기에서 커피와 디저트 칭찬이 가장 많아요.',
      menus: [
        {
          name: '초코테린느 샌드',
          price: '10,000원',
          why: '점심 바로 뒤라 디저트로 좋아요. 말차맛도 같은 값이에요',
        },
        {
          name: '트러플잠봉뵈르 샌드위치',
          price: '11,000원',
          why: '메뉴판 맨 위 샌드위치. 배가 남으면 나눠 먹어요',
        },
        {
          name: '커피',
          price: '가격은 매장에서 확인',
          why: '후기 1위가 "커피가 맛있어요"예요',
        },
      ],
      tip: '밥 먹고 바로 가니까 커피에 테린느 하나를 나눠 먹는 정도가 좋아요.',
      hours: '일~목 10:00–21:00 · 금·토 10:00–22:00 (마지막 주문은 30분 전)',
      address: '서울 마포구 독막로7길 57 2층, 3층',
      access: '합정역 3번 출구에서 465m · 젠틀몬스터 본사 맞은편',
      photo: shopPhoto('20261102_99/1793580459951S1w9V_JPEG/KakaoTalk_20261102_093158992.jpg'),
      labelSide: 'right',
    },
    {
      id: 'yeonnam-jumak',
      name: '연남주막1987',
      placeId: '1252808612',
      lat: 37.5593137,
      lng: 126.9238721,
      time: '17:00',
      until: '19:30',
      icon: '🍶',
      kind: '주막 · 막걸리와 전',
      blurb: '전과 도리탕에 막걸리를 곁들이는 주점이에요. 막걸리만 12종이 넘어요.',
      menus: [
        {
          name: '곱도리탕',
          price: '34,000원',
          why: '가게 대표 메뉴. 음식 중 후기에 가장 많이 나와요',
        },
        {
          name: '육새전',
          price: '26,000원',
          why: '육전과 새우전을 한 번에. 최근 주간 인기 2위예요',
        },
        {
          name: '꿀복숭아 막걸리',
          price: '13,900원',
          why: '가게 대표 술이에요',
        },
        {
          name: '날치알볶음밥',
          price: '5,000원',
          why: '도리탕 국물에 볶아요. 최근 주간 인기 1위예요',
        },
      ],
      tip: '8시에 한 곳 더 가니까 육새전에 막걸리로 가볍게, 배고프면 곱도리탕과 볶음밥으로 해요.',
      hours: '평일 15:00–03:00 · 주말 12:00–03:00 (마지막 주문 02:00)',
      address: '서울 마포구 동교로 212-5 1층',
      phone: '070-4143-1987',
      access: '홍대입구역 3번 출구에서 203m',
      photo: shopPhoto('20240415_89/1713177058720N9UgI_JPEG/1Y9A7293.jpg'),
      labelSide: 'left',
    },
    {
      id: 'jeongche',
      name: '정체 (망원정체)',
      placeId: '2025385642',
      lat: 37.5563373,
      lng: 126.9063848,
      time: '20:00',
      until: '22:00',
      icon: '🥂',
      kind: '한식 주점',
      blurb:
        '제철 회와 한식 안주를 색다르게 내는 망원동 주점이에요. 네이버지도에는 "정체"로 나와요.',
      menus: [
        {
          name: '방앗간에서 짜온 명품 우니 들기름면',
          price: '20,000원',
          why: '가게 대표 메뉴. 2차로 부담이 적어요',
        },
        {
          name: '한우2++차돌박이 사시미 한상',
          price: '시가',
          why: '가게 대표 메뉴. 얼리지 않은 생고기래요',
        },
        {
          name: '오늘의 파스타',
          price: '시가',
          why: '후기에 파스타가 가장 많이 나와요. 날마다 바뀌니 직원에게 물어봐요',
        },
      ],
      tip: '앞에서 먹고 오니까 들기름면에 제철 안주 하나면 충분해요.',
      hours: '평일 17:00–01:00 · 주말 16:00–01:00',
      address: '서울 마포구 포은로8길 28-6 1층',
      phone: '0507-1439-2157',
      access: '망원역 2번 출구에서 435m',
      note: '술 주문이 필수이고, 자리가 다 차면 2시간 30분까지 앉을 수 있다는 후기가 있어요 (2026-08-20 블로그).',
      photo: shopPhoto('20260209_240/17706408946976M4Js_JPEG/IMG_4403.jpeg'),
      booking: {
        label: '네이버 예약 (가게 페이지)',
        url: 'https://map.naver.com/p/entry/place/2025385642',
      },
    },
  ],
  legs: [
    { mode: 'walk', minutes: 1, text: '걸어서 1분 (80m)' },
    { mode: 'walk', minutes: 20, text: '걸어서 20분 (1.3km) · 버스를 타도 18분' },
    {
      mode: 'transit',
      minutes: 21,
      text: '마을버스 마포09로 21분 · 동교로사거리 → 망원동월드컵시장',
    },
  ],
};

export const OUTINGS: Outing[] = [HONGDAE_DAY];
