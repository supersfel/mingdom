import type { Course } from './course.ts';

/** Where a group of nights is spent. */
export interface StayNight {
  id: 'nagoya' | 'gero' | 'last';
  label: string;
  nights: string[];
  /** Why this area (from the plan: buses, trains, the airport). */
  advice: string;
}

export interface Stay {
  id: string;
  /** Night groups this place suits (a Nagoya hotel works for the first two nights and the last). */
  nights: StayNight['id'][];
  name: string;
  /** Short name for the map label. */
  short: string;
  ja: string;
  /** English name as booking sites show it. */
  en?: string;
  near: string;
  kind: 'hotel' | 'ryokan';
  /** Price as a booking site showed it, with what it covers. A reference, not a quote. */
  price: string;
  why: string;
  access?: string;
  /** The night groups where this is my first choice. */
  best?: StayNight['id'][];
  map: string;
  /** From OpenStreetMap only, never guessed; missing = no pin. */
  coord?: { lat: number; lng: number; source: string; approx?: true };
  links: { label: string; url: string }[];
  checked: string;
}

export const STAY_NIGHTS: StayNight[] = [
  {
    id: 'nagoya',
    label: '첫 2박 · 1/12 · 1/13',
    nights: ['2027-01-12', '2027-01-13'],
    advice:
      '나고야역 근처가 좋아요. 1/13 시라카와고 버스(메이테쓰 버스센터)와 1/14 게로행 특급이 모두 나고야역에서 출발해요.',
  },
  {
    id: 'gero',
    label: '게로 1박 · 1/14',
    nights: ['2027-01-14'],
    advice:
      '1박 2식 료칸이 좋아요(저녁 가이세키 + 온천). 게로역에서 걸어갈 수 있거나 역 송영 버스가 있는 곳을 고르세요.',
  },
  {
    id: 'last',
    label: '마지막 1박 · 1/15',
    nights: ['2027-01-15'],
    advice:
      '1/16 아침 07:50 메이테쓰 나고야역에서 공항행 μSKY를 타요. 나고야역 바로 옆이면 아침이 편하고, 첫 2박과 같은 호텔이면 짐을 맡겨 두고 게로에 다녀올 수 있어요.',
  },
];

const CHECKED = '2026-12-10';

/** Candidates found 2026-12-10 (prices shown by the linked sites, no date set: check yours). */
export const STAYS: Stay[] = [
  {
    id: 'daiwa-taiko',
    nights: ['nagoya', 'last'],
    name: '다이와 로이넷 호텔 나고야 다이코도리구치',
    short: '다이와',
    ja: 'ダイワロイネットホテル名古屋太閤通口',
    near: '나고야역 신칸센 출구 쪽',
    kind: 'hotel',
    price: '1인 1실 약 12,000엔~ · 2인 1실 약 16,000엔~',
    why: '역에서 가깝고 방이 넓은 편(더블 21㎡~). 값과 위치의 균형이 가장 좋아요.',
    best: ['nagoya'],
    map: 'ダイワロイネットホテル名古屋太閤通口',
    // OSM에 '다이와 로이넷'이 椿町에 두 곳 있어 지점 이름까지는 못 맞췄다: 다이코도리 출구 쪽 것을 대략 위치로.
    coord: {
      lat: 35.1719437,
      lng: 136.8789505,
      source: 'https://www.openstreetmap.org/node/1872259431',
      approx: true,
    },
    links: [
      { label: '나고야시 관광 사이트', url: 'https://www.nagoya-info.jp/accommodation/detail/26/' },
      { label: '자란 (가격·예약)', url: 'https://www.jalan.net/yad341332' },
    ],
    checked: CHECKED,
  },
  {
    id: 'jr-gate-tower',
    nights: ['nagoya', 'last'],
    name: '나고야 JR 게이트타워 호텔',
    short: 'JR 게이트',
    ja: '名古屋JRゲートタワーホテル',
    near: 'JR 나고야역 바로 위',
    kind: 'hotel',
    price: '2인 1실 1인당 약 13,000엔 (2박 합계 기준 표시)',
    why: '역 건물 안이라 비 오거나 짐 많을 때 가장 편해요. 전망 좋은 고층.',
    best: ['last'],
    map: '名古屋JRゲートタワーホテル',
    coord: {
      lat: 35.1722678,
      lng: 136.8827586,
      source: 'https://www.openstreetmap.org/way/51080885',
    },
    links: [
      {
        label: 'KNT (가격·예약)',
        url: 'https://www.knt.co.jp/highclass/yado/planlist/S230321/?StayCount=1',
      },
    ],
    checked: CHECKED,
  },
  {
    id: 'mitsui-premier',
    nights: ['nagoya', 'last'],
    name: '미쓰이 가든 호텔 나고야 프리미어',
    short: '미쓰이',
    ja: '三井ガーデンホテル名古屋プレミア',
    near: '나고야역 사사시마 쪽',
    kind: 'hotel',
    price: '가격 자료를 못 찾았어요 (예약 사이트에서 날짜로 확인)',
    why: '고층 대욕장이 있는 중상급 호텔. 저녁에 몸 녹이기 좋아요.',
    map: '三井ガーデンホテル名古屋プレミア',
    coord: {
      lat: 35.169905,
      lng: 136.8867198,
      source: 'https://www.openstreetmap.org/node/9480399658',
    },
    links: [{ label: '자란 (가격·예약)', url: 'https://www.jalan.net/yad328255/' }],
    checked: CHECKED,
  },
  {
    id: 'toyoko-sakuradori',
    nights: ['nagoya', 'last'],
    name: '도요코인 나고야역 사쿠라도리구치 신관',
    short: '도요코인',
    ja: '東横INN名古屋駅桜通口新館',
    near: '나고야역 사쿠라도리 출구',
    kind: 'hotel',
    price: '싱글 약 9,900엔 (12월 하루 표시)',
    why: '가장 저렴한 쪽. 무료 조식, 방은 작아요.',
    map: '東横INN名古屋駅桜通口新館',
    links: [
      {
        label: '호텔스닷컴 (가격·예약)',
        url: 'https://jp.hotels.com/ho484823424/dong-heng-inn-ming-gu-wu-yi-ying-tong-kou-xin-guan-ming-gu-wu-shi-ri-ben',
      },
      { label: '자란', url: 'https://www.jalan.net/yad336621/' },
    ],
    checked: CHECKED,
  },
  {
    id: 'dormy-sakae',
    nights: ['nagoya', 'last'],
    name: '도미인 PREMIUM 나고야 사카에 (천연온천)',
    short: '도미인',
    ja: '天然温泉 錦鯱の湯 ドーミーインPREMIUM名古屋栄',
    near: '사카에·후시미',
    kind: 'hotel',
    price: '1실 19,600~21,900엔 · 조식 +약 3,000엔',
    why: '천연온천 대욕장. 사카에 저녁 동선은 좋지만 나고야역까지 지하철을 타야 해요.',
    access: '지하철 후시미역 2번 출구 도보 4분, 사카에역 8번 출구 도보 8분',
    map: 'ドーミーインPREMIUM名古屋栄',
    coord: {
      lat: 35.1692388,
      lng: 136.9011339,
      source: 'https://www.openstreetmap.org/node/4461543790',
    },
    links: [{ label: '자란 (가격·예약)', url: 'https://www.jalan.net/yad301996/' }],
    checked: CHECKED,
  },
  {
    id: 'apa-ekimae',
    nights: ['nagoya', 'last'],
    name: '아파 호텔 나고야에키마에',
    short: '아파',
    ja: 'アパホテル〈名古屋駅前〉',
    en: 'APA Hotel Nagoya Ekimae',
    near: '나고야역 서쪽(다이코도리구치) · 에스카 지하상가 E7 출구 도보 4분',
    kind: 'hotel',
    price: '우리 예약: 2박 35,133엔, 조식 포함 (아고다 2026-12-17)',
    why: '역 서쪽이라 값이 싼 편이고 남녀 대욕장(노천탕 포함)이 있어요. 노리타케의 숲까지 가까워요. 다만 방이 작아요: 트윈 14㎡에 침대 폭 110cm 두 개라 큰 캐리어 둘을 펴기 빠듯해요. 메이테쓰 버스센터·메이테쓰 나고야역은 역 반대편(동쪽)이라 아침에 짐 들고 역을 건너야 해요.',
    access:
      'JR·신칸센 나고야역 에스카 지하상가 E7 출구 도보 4분, 다이코도리구치 도보 7분, 지하철 나고야역 도보 약 10분',
    map: 'アパホテル 名古屋駅前',
    coord: {
      lat: 35.1724383,
      lng: 136.8787759,
      source: 'https://www.openstreetmap.org/node/9733836517',
    },
    links: [
      {
        label: '아파 공식 (객실·예약)',
        url: 'https://www3.apahotel.com/hotel/tokai/aichi/nagoyaekimae',
      },
      { label: '자란 (가격·예약)', url: 'https://www.jalan.net/yad336798/' },
    ],
    checked: '2026-12-14',
  },
  {
    // 사용자가 마지막 1박으로 예약 (아고다, 2026-12-17).
    id: 'ibis-styles-nagoya',
    nights: ['last'],
    name: '이비스 스타일 나고야',
    short: '이비스 스타일',
    ja: 'イビススタイルズ名古屋',
    en: 'ibis Styles Nagoya',
    near: '나고야역 동쪽(사쿠라도리구치) · 유니몰 지하상가 4번 출구 도보 2분',
    kind: 'hotel',
    price: '아고다에서 예약 (금액은 예약 화면에서 확인)',
    why: '나고야역 동쪽이라 1/16 아침 메이테츠 μSKY 타는 역까지 가까워요. 게로에서 12:04에 나고야역에 내려 바로 짐을 맡길 수 있어요.',
    access: 'JR 나고야역 사쿠라도리구치 도보 8분 (공식), 유니몰 지하상가 4번 출구 도보 2분',
    map: 'イビススタイルズ名古屋',
    coord: {
      lat: 35.1690771,
      lng: 136.8892871,
      source: 'https://www.openstreetmap.org/node/10597843105',
    },
    links: [{ label: '호텔 공식', url: 'https://all.accor.com/hotel/B4F6/index.en.shtml' }],
    checked: '2026-12-17',
  },
  {
    id: 'princess-garden',
    nights: ['nagoya', 'last'],
    name: '프린세스 가든 호텔',
    short: '프린세스 가든',
    ja: 'プリンセスガーデンホテル',
    near: '사카에 3초메 · 야바초역 도보 약 8분 · 오스 상점가 도보 약 15분',
    kind: 'hotel',
    price: '1실 약 6,100엔~ (Trip.com 최저가 표시, 날짜 따라 크게 달라요) · 조식 별도',
    why: '값이 싸고 대욕장·넓은 방이 좋다는 평(Trip.com 8.5/10). 1/15 오후 오스·사카에 일정과 가까워 마지막 1박에 맞아요. 다만 건물·설비가 오래됐고 프런트가 불친절했다는 후기도 있어요. 나고야역까지 지하철로 한 번 가야 해서, 이른 버스·특급이 있는 첫 2박에는 역 앞이 더 편해요.',
    access:
      '지하철 사카에역 사카에치카 8번 출구에서 도보 3~8분(사이트마다 달라요), 나고야역에서 지하철 약 5분',
    map: 'プリンセスガーデンホテル 名古屋',
    coord: {
      lat: 35.1663739,
      lng: 136.9051986,
      source: 'https://www.openstreetmap.org/node/4275426921',
    },
    links: [
      { label: '자란 (가격·예약)', url: 'https://www.jalan.net/yad332469/' },
      {
        label: 'Trip.com (후기)',
        url: 'https://jp.trip.com/hotels/nagoya-hotel-detail-1676808/princess-garden-hotel/',
      },
    ],
    checked: '2026-12-14',
  },
  {
    id: 'suimeikan',
    nights: ['gero'],
    name: '스이메이칸',
    short: '스이메이칸',
    ja: '下呂温泉 水明館',
    near: '게로역 도보 3분',
    kind: 'ryokan',
    price: '1박 2식 19,800엔~',
    why: '역에서 가깝고 대욕장이 3곳. 처음 가는 게로에 무난해요.',
    access: 'JR 다카야마본선 게로역 도보 3분 · 체크인 14:00 / 체크아웃 11:00',
    map: '下呂温泉 水明館',
    coord: {
      lat: 35.8051407,
      lng: 137.2413245,
      source: 'https://www.openstreetmap.org/node/5038001190',
    },
    links: [{ label: 'KNT (가격·예약)', url: 'https://www.knt.co.jp/yado/sp/suimeikan/' }],
    checked: CHECKED,
  },
  {
    // 예약함 (사용자 2026-12-14, 아고다). 예약번호는 레포에 두지 않는다.
    id: 'fugaku',
    nights: ['gero'],
    name: '게로 온센 후가쿠',
    short: '후가쿠',
    ja: '下呂温泉 冨岳',
    en: 'Gero Onsen Fugaku',
    near: '게로역 도보 10분 · 무료 송영',
    kind: 'ryokan',
    price: '1박 2식 2명 JPY 39,653 (아고다, 세금 포함) · 라쿠텐 1인 18,700~35,200엔',
    why: '저녁·아침 모두 방에서 먹어요(히다규 120g 호바미소 구이 또는 샤부샤부, 10가지 안팎). 노천탕에서 히다강이 보이고 전세탕 45분 무료. 라쿠텐 종합 4.50(리뷰 817).',
    best: ['gero'],
    access:
      '게로역에서 무료 송영(예약 필요: 역→숙소 14:20~18:30, 숙소→역 07:30~10:00) · 체크인 15:00 / 체크아웃 10:00',
    map: '下呂温泉 冨岳',
    links: [
      { label: '라쿠텐 (소개·리뷰)', url: 'https://travel.rakuten.co.jp/HOTEL/13987/13987.html' },
    ],
    checked: '2026-12-14',
  },
  {
    id: 'yunoshimakan',
    nights: ['gero'],
    name: '유노시마칸',
    short: '유노시마칸',
    ja: '湯之島館',
    near: '게로 온천가 위쪽 숲',
    kind: 'ryokan',
    price: '1박 2식 18,360~29,160엔',
    why: '국가 등록 유형문화재 건물, 식사 평이 좋아요. 역에서 걸어 20분이라 송영 확인.',
    access: '게로역 도보 20분 (송영 여부는 예약 때 확인)',
    map: '湯之島館',
    coord: {
      lat: 35.8120652,
      lng: 137.2416892,
      source: 'https://www.openstreetmap.org/node/4199694891',
    },
    links: [{ label: '잇큐 (가격·예약)', url: 'https://www.ikyu.com/theme/h210020/' }],
    checked: CHECKED,
  },
  {
    id: 'ogawaya',
    nights: ['gero'],
    name: '오가와야',
    short: '오가와야',
    ja: '下呂温泉 小川屋',
    near: '히다강 앞',
    kind: 'ryokan',
    price: '자료마다 달라요 (예약 사이트에서 날짜로 확인)',
    why: '강이 보이는 노천탕과 100첩 다다미 목욕탕이 이야깃거리.',
    map: '下呂温泉 小川屋',
    coord: {
      lat: 35.8086321,
      lng: 137.2419217,
      source: 'https://www.openstreetmap.org/node/7194617683',
    },
    links: [{ label: 'aumo 소개', url: 'https://aumo.jp/articles/136242' }],
    checked: CHECKED,
  },
  {
    id: 'mutsumikan',
    nights: ['gero'],
    name: '무쓰미칸',
    short: '무쓰미칸',
    ja: '睦館',
    near: '게로역 도보 2분',
    kind: 'ryokan',
    price: '1인 16,500엔~',
    why: '역 바로 앞, 료칸 중 저렴한 편.',
    map: '下呂温泉 睦館',
    links: [{ label: '자란 소개', url: 'https://www.jalan.net/220000/spt_guide000000188097/' }],
    checked: CHECKED,
  },
];

/** How to book, step by step (the same for every candidate). */
export const BOOKING_STEPS: string[] = [
  '날짜(체크인~체크아웃)와 인원을 넣고 공식 사이트와 예약 사이트(자란·라쿠텐·아고다·부킹닷컴) 가격을 비교해요.',
  '"무료 취소" 플랜을 고르면 일정이 바뀌어도 안심이에요. 취소 마감일을 메모해 두세요.',
  '료칸은 "1박 2식"을 고르고, 저녁 시작 시간(보통 18:00 전후)과 게로역 송영 버스를 요청란에 적어요.',
  '나고야 호텔엔 "게로 1박 동안 큰 짐 보관"을 요청란에 적어요 (아래 일본어 문장).',
  '확인 메일을 캡처해 두고(준비물에 있어요), 예약번호를 이 화면 메모에 남겨요.',
];

/** A line to paste in the request box of the Nagoya hotel. */
export const LUGGAGE_REQUEST =
  '1月14日にチェックアウトした後、15日の午後まで大きい荷物を預かっていただけますか。';

/** Candidates for one night group. */
export function staysFor(list: readonly Stay[], night: StayNight['id']): Stay[] {
  return list.filter((s) => s.nights.includes(night));
}

const STAY_KEY = (night: StayNight['id']) => `stay:${night}`;

/** The chosen stay of a night group and whether it is booked, kept with the course. */
export function stayChoice(course: Course, night: StayNight['id']) {
  const [id, booked] = course[STAY_KEY(night)] ?? [];
  return { id: id ?? null, booked: booked === 'booked' };
}

export function chooseStay(course: Course, night: StayNight['id'], id: string | null): Course {
  const { [STAY_KEY(night)]: _old, ...rest } = course;
  return id ? { ...rest, [STAY_KEY(night)]: [id] } : rest;
}

export function markBooked(course: Course, night: StayNight['id'], booked: boolean): Course {
  const { id } = stayChoice(course, night);
  if (!id) return course;
  return { ...course, [STAY_KEY(night)]: booked ? [id, 'booked'] : [id] };
}

/** The hotels that are actually booked, out of every candidate (#778). */
export function bookedStays(
  stays: readonly Stay[],
  bookings: readonly { stayId?: string }[],
): Stay[] {
  const ids = new Set(bookings.map((b) => b.stayId));
  return stays.filter((s) => ids.has(s.id));
}
