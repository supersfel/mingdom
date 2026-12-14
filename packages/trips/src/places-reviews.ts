import type { PlaceReviews } from './places.ts';

const READ = '2026-12-15';
const ta = (id: string) => ({ label: '트립어드바이저', url: `https://www.tripadvisor.com/${id}` });
const wl = (id: string) => ({
  label: 'Wanderlog 후기 모음',
  url: `https://wanderlog.com/place/details/${id}`,
});
const glt = (path: string) => ({ label: 'GLTJP 후기', url: `https://www.gltjp.com/en/${path}` });

/**
 * What people who went say, summarized in my words from the cited review pages (#162, 사용자
 * 2026-12-03 "실제 블로그 리뷰 … 철저하게"). Short paraphrase only, never copied text. Individual
 * reviews, so waits and crowds are anecdotes, not promises.
 */
export const PLACE_REVIEWS: Record<string, PlaceReviews> = {
  shirakawago: {
    good: [
      '1~2월에 가야 눈 덮인 마을을 볼 확률이 높다는 말이 많아요.',
      '평일 오전이 덜 붐빈다는 후기가 많아요.',
    ],
    watch: [
      '1월 말에 갔는데 눈 대신 비만 왔다는 후기도 있어요 — 눈이 확실하진 않아요.',
      '발이 젖고 손이 시려 일찍 돌아왔다는 말이 많아요. 방수 신발·장갑 필수.',
      '폭설 때 버스가 늦거나 줄어든다는 안내가 있어요.',
    ],
    sources: [
      {
        label: 'Tokyo Weekender 겨울 안내',
        url: 'https://www.tokyoweekender.com/travel/shirakawa-go-winter-travel-guide/',
      },
      { label: '겨울 방문 정리', url: 'https://onedayawaytravel.com/shirakawa-go-winter/' },
    ],
    checked: READ,
  },
  'nagoya-castle': {
    good: [
      '천수각은 못 들어가도 혼마루 어전 하나로 갈 만했다는 후기가 대부분이에요.',
      '어전 안 금박 장지문·천장 그림이 정교하다는 칭찬이 많아요.',
    ],
    watch: [
      '어전은 신발을 벗고 들어가요 (사물함·슬리퍼 있음).',
      '평일 오전에 가라는 조언이 있어요.',
    ],
    sources: [ta('320128'), glt('review/item/12774/')],
    checked: READ,
  },
  horaiken: {
    good: ['본점에서 10시 반쯤 번호표를 받아 12시 40분에 바로 앉았다는 후기가 있어요.'],
    watch: [
      '예약을 안 받고, 본점은 번호표(시간 지정)를 나눠 줘요. 오픈 전에 받아 두라는 조언.',
      '대기 20분~3시간까지 후기마다 달라요. 점심 피크엔 1시간 넘게 기다렸다는 말도.',
      '마쓰자카야점은 기다리는 동안 백화점 구경이 된다는 후기가 있어요.',
    ],
    sources: [
      { ...wl('1538904'), label: 'Wanderlog 후기 (본점)' },
      { ...wl('1538907'), label: 'Wanderlog 후기 (마쓰자카야점)' },
    ],
    checked: READ,
  },
  'gero-onsen': {
    good: [
      '거리 족욕(9곳 중 7곳 무료)을 돌아다니는 게 제일 즐거웠다는 말이 많아요.',
      '역 앞 족욕은 강과 다리가 보여 경치가 좋다는 평이에요.',
    ],
    watch: ['9곳 중 2곳은 유료 시설 안이라 돈을 내요.'],
    sources: [
      {
        label: '국토교통성 다국어 안내 (족욕)',
        url: 'https://www.mlit.go.jp/tagengo-db/en/R1-01147.html',
      },
      { label: 'GaijinPot 걷기 후기', url: 'https://blog.gaijinpot.com/walk-around-gero-onsen/' },
    ],
    checked: READ,
  },
  atsuta: {
    good: [
      '숲이 넓고 울창해서 사람이 많아도 붐비는 느낌이 덜하다는 후기가 많아요.',
      '트립어드바이저 평점 4.2 (리뷰 약 1,800개).',
    ],
    watch: ['현지 참배객이 많고, 외국인용 안내가 부족하다는 의견이 있어요.'],
    sources: [ta('320120'), wl('6338')],
    checked: READ,
  },
  'railway-park': {
    good: [
      '철도에 관심 없어도 볼거리·설명이 많아 재밌었다는 평이 많아요 (트립어드바이저 4.3).',
      '쉴 의자가 넉넉하다는 후기가 있어요.',
    ],
    watch: [
      '시내에서 조금 멀어요 (나고야역에서 아오나미선 약 30분).',
      '체험(운전 시뮬레이터)은 일찍 마감된다는 후기가 있어요.',
    ],
    sources: [ta('2064887'), wl('6334')],
    checked: READ,
  },
  osu: {
    good: [
      '길거리 음식 종류가 많고 맛있다는 칭찬이 제일 많아요.',
      '전통 가게부터 오타쿠 상점까지 섞여 구경이 재밌다는 평이에요.',
    ],
    watch: [
      '가게가 너무 많아 정신없다는 의견도 있어요.',
      '사기보다 구경이 재밌는 곳이라는 말. 오후 반나절 잡으라는 조언.',
    ],
    sources: [
      wl('759867'),
      {
        label: 'Trip.com 후기',
        url: 'https://ca.trip.com/review/osu-shopping-district-10548329-164628255',
      },
    ],
    checked: READ,
  },
  yabaton: {
    good: ['튀김은 바삭, 고기는 부드럽고 촉촉하다는 평이 많아요. 본점은 자리가 넓어요.'],
    watch: [
      '식사 시간엔 1시간 가까이 줄 섰다는 후기가 많아요. 평일 저녁 늦게는 5분이었다는 말도.',
      '된장 소스가 진해서 먹다 보면 물린다는 의견이 있어요.',
    ],
    sources: [wl('2667895')],
    checked: READ,
  },
};
