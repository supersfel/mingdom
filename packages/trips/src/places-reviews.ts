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
  yuamiya: {
    good: [
      '가게 앞 족욕에 발 담그고 디저트 먹는 게 제일 좋았다는 말이 많아요 (시간 제한 없음).',
      '따뜻한 푸딩이 진하고 부드럽다는 칭찬이 많아요. 온천 달걀 소프트크림이 대표.',
    ],
    watch: [
      '카라멜 소스가 많이 달다는 의견 — 푸딩을 먼저 맛보고 소스를 부으라는 조언.',
      '족욕 자리가 많지 않고, 영어 메뉴가 없었다는 후기가 있어요.',
    ],
    sources: [
      wl('2675592'),
      { label: 'GLTJP 안내', url: 'https://www.gltjp.com/en/directory/item/15954/' },
    ],
    checked: READ,
  },
  'komeda-unimall': {
    good: [
      '오전 11시 전에 음료를 시키면 토스트·달걀이 무료라 가성비가 좋다는 평이 많아요.',
      '팥(오구라) 토스트가 제일 맛있었다는 말이 많아요. 푹신한 소파 자리도 칭찬.',
    ],
    watch: [
      '커피 맛은 평범하다는 의견 — 커피보다 모닝 세트를 먹으러 가는 곳이에요.',
      '나고야역 근처 지점은 아침에 줄이 꽤 길었다는 후기가 있어요.',
    ],
    sources: [
      {
        label: 'Nagoya is Not Boring 모닝 안내',
        url: 'https://www.nagoyaisnotboring.com/nagoya-breakfast-nagoya-morning-service',
      },
      { ...wl('2665479'), label: 'Wanderlog 코메다 후기' },
    ],
    checked: READ,
  },
  'ogimachi-view': {
    good: ['눈 덮인 갓쇼 지붕을 한눈에 내려다보는 풍경이 최고였다는 후기가 대부분이에요.'],
    watch: [
      '걸어서 오르막 10~20분. 겨울엔 길이 막히기도 해 유료 셔틀(편도 약 200엔)을 권해요.',
      '눈·얼음이 심하면 셔틀이 안 다닐 수 있어요. 미끄럼 방지 신발 필수.',
    ],
    sources: [
      ta('11850051'),
      {
        label: 'Snow Monkey Resorts 안내',
        url: 'https://www.snowmonkeyresorts.com/activities/shirakawa-go-observation-deck/',
      },
    ],
    checked: READ,
  },
  'mirai-tower': {
    good: [
      '해 질 녘에 올라가면 낮 풍경과 야경을 한 번에 본다는 조언이 많아요.',
      '밤에 사람이 적을 땐 천천히 야경을 즐겼다는 후기가 있어요 (일본 야경 유산).',
    ],
    watch: ['해 질 녘·주말은 붐벼요. 평일 추천.', '입장료 어른 1,300엔 (가기 전 확인).'],
    sources: [
      { label: 'GLTJP 후기 모음', url: 'https://www.gltjp.com/en/directory/review/11764/' },
      {
        label: '아이치현 야경 안내',
        url: 'https://aichinow.pref.aichi.jp/en/night/search/detail/454/',
      },
    ],
    checked: READ,
  },
  'toyota-museum': {
    good: [
      '직원이 직접 방직기·금속 가공을 돌려 보여 줘서 지루하지 않다는 평이 많아요.',
      '영어 되는 직원과 자세한 설명을 칭찬하는 후기가 많아요.',
    ],
    watch: [
      '자동차 박물관을 기대하면 규모가 작다는 의견도 있어요 (독일 자동차 박물관 비교).',
      '월요일 휴관이에요.',
    ],
    sources: [
      wl('6332'),
      {
        label: 'Japan Travel 방문기',
        url: 'https://en.japantravel.com/aichi/toyota-commemorative-museum/29863',
      },
    ],
    checked: READ,
  },
  'yamachan-honten': {
    good: [
      '후추 팍팍 뿌린 바삭한 데바사키가 맥주랑 딱이라는 평이 많아요.',
      '본점은 밤늦게 가니 대기가 길지 않았다는 후기가 있어요.',
    ],
    watch: [
      '짜다는 의견이 꽤 있어요. 매운 맛은 특히 짰다는 후기.',
      '저녁 피크엔 30분쯤 기다렸다는 말 — 줄이 길면 포장해 숙소에서 먹으라는 조언.',
    ],
    sources: [
      { label: 'GLTJP 후기 (본점)', url: 'https://www.gltjp.com/en/directory/review/11890/' },
      {
        label: 'Trip.com 후기 (본점)',
        url: 'https://uk.trip.com/restaurant/japan/nagoya/detail/sekai-no-yamachan-honten-19821886',
      },
    ],
    checked: READ,
  },
  oasis21: {
    good: [
      '낮엔 그저 그런데 밤에 불이 켜지면 확 예쁘다는 후기가 많아요.',
      '유리 지붕 위 산책로를 한 바퀴 돌며 미라이 타워 야경을 같이 보라는 조언.',
    ],
    watch: [
      '지붕(물의 우주선)은 21시까지라는 안내가 있어요 (가기 전 확인).',
      '타워 점검 날엔 조명이 꺼져 있었다는 후기가 있어요.',
    ],
    sources: [
      { label: 'GLTJP 후기 모음', url: 'https://www.gltjp.com/en/directory/review/11848/' },
      {
        label: 'Trip.com 후기',
        url: 'https://us.trip.com/travel-guide/review-attraction/oasis-21-22864837/163188828',
      },
    ],
    checked: READ,
  },
  bonbon: {
    good: [
      '1949년부터 그대로인 옛날식 케이크 맛이 좋다는 평이 많아요. 마롱(밤) 케이크가 인기.',
      '쇼와 시대 다방 분위기 자체를 즐기러 간다는 후기가 많아요.',
    ],
    watch: ['주말엔 가끔 기다린다는 후기가 있어요.'],
    sources: [
      wl('2562954'),
      {
        label: '나고야시 관광 안내 (레트로 다방)',
        url: 'https://nagoya-info.jp/en/feature/detail/74',
      },
    ],
    checked: READ,
  },
  'yamamotoya-matsuzakaya': {
    good: [
      '보글보글 끓는 질그릇째 나와 추운 날 몸이 데워진다는 평이 많아요.',
      '된장 국물이 깊고 진하다는 칭찬이 많아요.',
    ],
    watch: [
      '면이 일부러 덜 익힌 듯 단단해요 — 쫄깃해서 좋다는 사람, 딱딱하다는 사람이 갈려요.',
      '국물이 짜다는 의견도 있어요. (후기는 본점 위주예요)',
    ],
    sources: [
      { label: 'GLTJP 후기 (본점)', url: 'https://www.gltjp.com/en/directory/review/11888/' },
      { label: '아이치현 음식 안내', url: 'https://aichi-now.jp/en/foods/detail/30' },
    ],
    checked: READ,
  },
  'miya-kishimen': {
    good: [
      '신궁 숲 안에서 먹는 분위기가 좋다는 평이 많아요.',
      '키시멘 면이 우동보다 가볍고 쫄깃하다는 후기가 있어요. 단팥죽·소프트크림도 인기.',
    ],
    watch: ['양에 비해 비싸고 맛은 평범했다는 의견도 있어요.'],
    sources: [
      { label: 'GLTJP 안내', url: 'https://www.gltjp.com/en/directory/item/14758/' },
      {
        label: 'Just One Cookbook 방문기',
        url: 'https://www.justonecookbook.com/atsuta-shrine-nagoya',
      },
    ],
    checked: READ,
  },
  'tokugawa-museum': {
    good: [
      '겐지 이야기 두루마리·칼 같은 진품을 가까이 본다는 칭찬이 많아요 (트립어드바이저 4.1).',
      '실내 관람 뒤 옆 정원(도쿠가와엔)을 걸으며 쉬기 좋았다는 후기가 있어요.',
    ],
    watch: ['평일 오전이 덜 붐빈다는 조언이 있어요. 주차가 적어 대중교통 추천.'],
    sources: [ta('320139'), wl('6342')],
    checked: READ,
  },
  noritake: {
    good: [
      '장인이 그릇 만드는 과정을 바로 앞에서 보여 줘서 재밌다는 평이 많아요.',
      '예약 없이 접시·머그에 그림 그리기 체험을 할 수 있어 좋았다는 후기가 있어요.',
    ],
    watch: [
      '아웃렛은 가끔 싸게 건지는 정도라는 의견이에요.',
      '정원 산책은 무료, 돈은 크래프트 센터에만 내요.',
    ],
    sources: [
      {
        label: "Fodor's 리뷰",
        url: 'https://fodors.fodors.com/world/asia/japan/nagoya-ise-shima-and-the-kii-peninsula/things-to-do/sights/reviews/noritake-garden-448344',
      },
      { label: 'Wanderlog 후기 모음', url: 'https://app.wanderlog.com/place/details/1717961' },
    ],
    checked: READ,
  },
  'jr-takashimaya': {
    good: [
      '신칸센 타기 전에 과자·선물을 한 번에 사기 편하다는 후기가 있어요.',
      '지하 식품관에 도카이 한정 브랜드가 많고, 개별 포장 과자가 나눠 주기 좋다는 팁.',
    ],
    watch: ['아쉬운 점을 적은 후기는 못 찾았어요. 가게마다 시간이 다르고 1월 1일은 쉰다는 안내.'],
    sources: [
      {
        label: '나고야시 관광 안내',
        url: 'https://nagoya-info.jp/en/souvenir/detail/78',
      },
      { label: 'GLTJP 방문기', url: 'https://www.gltjp.com/en/review/item/15431/' },
    ],
    checked: READ,
  },
  'gero-gassho': {
    good: [
      '갓쇼 가옥 10채 안에 들어가 볼 수 있고, 본관 위층 누에치기·베짜기 전시가 볼만하다는 평이 있어요.',
      '안에 족욕·손 담그는 온천이 있어 게로 온천과 묶어 들르기 좋다는 후기가 많아요.',
    ],
    watch: [
      '시라카와고보다 훨씬 작다는 의견이 있어요 — 큰 기대보단 가볍게.',
      '역에서 걸어서 20분쯤 걸려요. 차로는 5분.',
    ],
    sources: [glt('directory/item/11994/'), wl('187785')],
    checked: READ,
  },
  'gero-museum': {
    good: [
      '작지만 꼼꼼한 박물관이라는 평이에요. 온천 마을 입체 지도와 온천물 실험 전시가 재밌다는 후기.',
      '직원이 온천 역사를 친절하게 설명해 줬다는 말이 있어요.',
    ],
    watch: [
      '설명이 거의 일본어라 영어·한국어 안내는 적어요.',
      '바깥 족욕탕 물이 꽤 뜨겁다는 후기가 있어요.',
    ],
    sources: [wl('188141'), glt('directory/item/16031/')],
    checked: READ,
  },
  shirasagi: {
    good: [
      '강이 보이는 오래된 동네 목욕탕이라 짧게 몸 담그기 좋다는 평이에요.',
      '게로 온천 패스(유메구리 데가타)로도 들어갈 수 있었다는 후기가 있어요.',
    ],
    watch: [
      '비누·샴푸가 없어 가져가거나 사야 한다는 후기예요.',
      '큰 온천 시설이 아니라 짧게 들르는 곳이에요. 후기는 한 건뿐이라 참고만.',
    ],
    sources: [
      { label: 'Onsen Oni 후기', url: 'https://onsenoni.com/en/places/0d1074ea08-shirasaginoyu' },
    ],
    checked: READ,
  },
  'gero-baden': {
    good: [
      '히다규 버거가 인기라 하루 20개 한정이라는 안내가 있어요.',
      '세트의 히다규 요리가 육즙 있고 식감이 좋았다는 후기가 있어요.',
    ],
    watch: [
      '한정이라 늦게 가면 버거가 떨어질 수 있어요 — 점심 일찍 추천.',
      '가게가 크지 않아 자리가 좀 붙어 있다는 말이 있어요.',
    ],
    sources: [
      { label: 'FooTinder 후기', url: 'https://en.footinder.app/places/653d78f947ebc19d09c94502' },
      { label: 'Matcha 소개', url: 'https://matcha-jp.com/en/place-master/13766' },
    ],
    checked: READ,
  },
  'wada-house': {
    good: [
      '여러 층 다락에서 새끼줄로만 묶은 지붕 뼈대를 바로 볼 수 있어 신기하다는 평이 많아요.',
      '귀한 손님용·식구용 입구가 따로 있는 등 옛 생활 도구·문서를 가까이 본다는 후기.',
    ],
    watch: [
      '20~30분이면 다 본다는 안내예요.',
      '카드 안 되고 현금만이라는 안내가 있어요. 요금 표기가 300엔·400엔으로 갈려요.',
    ],
    sources: [
      {
        label: 'Japan Travel 방문기',
        url: 'https://en.japantravel.com/gifu/wada-gassho-house/657',
      },
      glt('directory/item/14793'),
    ],
    checked: READ,
  },
  'shirakawa-irori': {
    good: [
      '호바미소(잎에 구운 된장) 돼지고기가 달고 고소하다는 평이 많아요.',
      '버스터미널에서 1분이라 가깝고, 옛집 분위기에 빨리·친절하게 나온다는 후기.',
    ],
    watch: [
      '점심 피크엔 붐벼요. 소고기보다 두부·채소 쪽이 더 맛있었다는 의견도 있어요.',
      '영업시간 표기가 사이트마다 달라요.',
    ],
    sources: [wl('2679552'), glt('directory/item/15091/')],
    checked: READ,
  },
  'osu-kannon': {
    good: [
      '오스 상점가 입구라 같이 묶어 들르기 좋다는 평이 많아요. 입장·화장실 무료.',
      '생각보다 관광지 느낌이 덜하고 조용히 둘러볼 수 있었다는 후기가 있어요.',
    ],
    watch: [
      '일부러 찾아갈 정도는 아니라는 의견도 있어요 — 상점가 구경과 함께.',
      '본당 안쪽을 향한 사진은 금지예요. 비둘기 모이를 사면 비둘기가 몰려든대요.',
    ],
    sources: [ta('1309793'), wl('21791')],
    checked: READ,
  },
  aquarium: {
    good: [
      '돌고래 공연장 수조가 크고 범고래 훈련 공개가 인상적이었다는 후기가 많아요.',
      '흔한 돌고래 쇼일 줄 알았는데 생각보다 재밌었다는 말도 있어요.',
    ],
    watch: [
      '공연은 하루 몇 번뿐이라 시간표 먼저 보고, 좋은 자리는 일찍 가라는 조언.',
      '범고래 수조 앞이 붐벼요. 다 보려면 반나절 잡으라는 말이 많아요.',
      '고래류를 가둬 두는 것 자체가 불편했다는 후기도 있어요.',
    ],
    sources: [
      wl('6335'),
      {
        label: 'Lonely Planet 안내',
        url: 'https://www.lonelyplanet.com/points-of-interest/port-of-nagoya-public-aquarium/1505848',
      },
    ],
    checked: READ,
  },
  tokugawaen: {
    good: [
      '겨울엔 밋밋할 줄 알았는데 겨울 모란 전시가 볼만했다는 후기가 있어요.',
      '유료 구역의 폭포·연못 덕에 겨울에도 생기 있다는 평이에요. 겨울엔 한산해요.',
    ],
    watch: ['겨울 모란 전시는 새해 무렵 기간 한정이라 날짜를 먼저 확인해요.'],
    sources: [glt('review/item/12379/'), wl('6343')],
    checked: READ,
  },
  higashiyama: {
    good: [
      '입장료가 싸고 넓어서 가성비 좋은 동물원이라는 평이 있어요.',
      '겨울엔 사람이 적어 한산하게 볼 수 있다는 후기예요.',
    ],
    watch: [
      '겨울엔 밖에 나와 있는 동물이 적다는 말이 있어요.',
      '시설이 조금 낡았다는 의견도 있어요 (2019년 후기).',
    ],
    sources: [
      {
        label: 'NAVITIME 후기',
        url: 'https://japantravel.navitime.com/en/area/jp/spot/02301-1300916/',
      },
      glt('directory/review/11779/'),
    ],
    checked: READ,
  },
  'torikai-esca': {
    good: [
      '오야코동이 돈부리 그랑프리 금상을 여러 번 받은 집이에요. 인생 오야코동이라는 후기도.',
      '나고야역에서 걸어서 2분, 에스카 지하상가 안이라 이동 중 들르기 좋아요.',
    ],
    watch: [
      '닭고기가 질기고 냄새가 났다는 후기, 맛은 보통인데 비싸다는 일본 후기도 있어요.',
      '예약을 안 받는다는 안내예요.',
    ],
    sources: [
      { label: 'ぐるなび 후기', url: 'https://gurunavi.com/en/n074701/rev/rst' },
      { label: '나고야시 관광 안내', url: 'https://www.nagoya-info.jp/en/gourmet/detail/66' },
    ],
    checked: READ,
  },
  'furaibou-esca': {
    good: [
      '데바사키를 처음 만든 집으로 알려져 있어요. 바삭하고 후추가 세서 맥주랑 잘 맞는대요.',
      '터치 패널 주문에 빨리 나온다는 칭찬이 있어요 (체인 전체 후기).',
    ],
    watch: [
      '날개가 마르고 작다는 혹평도 있어요 — 취향을 탄다는 평.',
      '주말엔 붐벼서 자리 나기까지 기다릴 수 있어요.',
    ],
    sources: [wl('2267205'), glt('directory/item/13481')],
    checked: READ,
  },
  'misen-station': {
    good: [
      '마늘·고추가 듬뿍 들어간 나고야식 매운 라멘. 맵기를 고를 수 있어요.',
      '매운 걸 좋아해도 꽤 맵다는 후기가 많아요 — 매운맛 좋아하면 만족.',
    ],
    watch: [
      '맵기를 낮추려면 "아메리칸", 두 배는 "이탈리안"으로 주문해요.',
      '나고야역·야바초 지점이 다른 지점보다 맵다는 후기가 있어요.',
    ],
    sources: [
      wl('2624495'),
      { label: 'nippon.com 라멘 이야기', url: 'https://www.nippon.com/en/articles/-/13808' },
    ],
    checked: READ,
  },
  'science-museum': {
    good: [
      '세계 최대급 플라네타리움이 하이라이트라는 평이 많아요. 체험형 전시도 많아요.',
      '평일 오전이 덜 붐비고 좋은 회차를 잡기 쉽다는 조언이 있어요.',
    ],
    watch: [
      '플라네타리움 표는 따로 사야 하고, 주말엔 개관 후 금방 매진된다는 후기가 많아요.',
      '플라네타리움만 산 표로는 전시장에 못 들어가요. 온라인 예매가 있어요.',
    ],
    sources: [
      ta('592435'),
      { label: '과학관 온라인 예매 안내', url: 'https://ticket.ncsm.city.nagoya.jp/en/news/list' },
    ],
    checked: READ,
  },
  'compal-osu': {
    good: [
      '새우튀김·달걀·양배추가 든 에비후라이 샌드가 맛있었다는 칭찬이 많아요.',
      '뜨거운 진한 커피와 얼음 잔을 따로 줘서 직접 만드는 아이스커피가 재밌대요.',
    ],
    watch: ['쇼와 시대 느낌의 오래된 다방이에요. 말차 셰이크는 별로였다는 후기도 있어요.'],
    sources: [
      { label: '나고야시 관광 안내', url: 'https://www.nagoya-info.jp/en/gourmet/detail/23/' },
      wl('2907586'),
    ],
    checked: READ,
  },
  'maruya-jr': {
    good: [
      '장어가 겉은 살짝 바삭, 속은 촉촉하다는 칭찬이 많아요. 직원이 친절하대요.',
      '오후 4시쯤엔 줄 없이 들어갔다는 후기가 있어요.',
    ],
    watch: [
      '주말·점심(12~13시)·저녁(18~20시)엔 40분~1시간 반 기다렸다는 후기가 있어요.',
      '오래 기다릴 만큼 특별하진 않았다는 의견도 있어요.',
    ],
    sources: [
      wl('867150'),
      { label: 'ぐるなび 후기', url: 'https://gurunavi.com/en/n658405/rev/rst' },
    ],
    checked: READ,
  },
  shirotori: {
    good: [
      '관광객이 적어 조용히 천천히 걷기 좋다는 후기가 많아요. 입장료가 싸요.',
      '연못(이세만)과 언덕(온타케산)으로 지역 지형을 옮긴 정원이고, 가운데 찻집이 있어요.',
    ],
    watch: ['월요일 휴원이에요. 옛 안내엔 휴업으로 나오지만 2026년에도 행사가 열려 운영 중이에요.'],
    sources: [
      wl('6340'),
      { label: 'Klook 안내', url: 'https://www.klook.com/destination/p50191131-shirotori-garden' },
      {
        label: 'Aichi Now 2026 행사 안내',
        url: 'https://aichinow.pref.aichi.jp/spots/detail/2355/',
      },
    ],
    checked: READ,
  },
  'art-museum': {
    good: [
      '구로카와 기쇼가 설계한 건물 자체가 볼거리라는 후기가 많아요.',
      '시라카와 공원 안이라 과학관과 묶어 산책하기 좋다는 말이 많아요.',
    ],
    watch: ['소장품은 지역 작가 중심이라 특별전에 따라 만족도가 갈린대요. 전시를 보고 가세요.'],
    sources: [ta('592433'), wl('146946')],
    checked: READ,
  },
  'kusanagi-kan': {
    good: [
      '진짜 일본도를 직원 안내를 받아 직접 들어 볼 수 있는 체험이 있어요.',
      '칼을 좋아하면 흥미롭다는 평이에요. 보물관과 묶은 공통권이 있어요.',
    ],
    watch: [
      '설명이 거의 일본어뿐이라 외국인에겐 아쉽다는 후기가 있어요.',
      '자세한 개인 후기는 아직 적어요 (2021년 개관).',
    ],
    sources: [
      { label: 'Kanpai 안내', url: 'https://www.kanpai-japan.com/nagoya/atsuta-jingu' },
      ta('320120'),
    ],
    checked: READ,
  },
  'hisaya-odori': {
    good: [
      '"나고야의 센트럴파크"라는 말이 나올 만큼 깨끗하고 걷기 좋대요.',
      '레이야드 가게·카페가 줄지어 있고, 텔레비탑과 도심 풍경 사진 찍기 좋대요.',
    ],
    sources: [ta('1309812'), wl('146921')],
    checked: READ,
  },
  'nagoya-station': {
    good: [
      'ESCA 지하상가는 신칸센 출구 바로 옆이라 비·눈 오는 날 편하다는 후기가 많아요.',
      '야바톤·키시멘·코메다 등 나고야 음식이 한곳에 모여 있어요.',
    ],
    watch: ['점심 피크엔 유명 가게마다 줄이 있지만 회전은 빠르다는 후기예요.'],
    sources: [wl('146932')],
    checked: READ,
  },
  'yokoi-sumiyoshi': {
    good: [
      '앙카케 스파게티 원조로 알려진 집이에요. 굵은 면에 후추 맛 진한 소스.',
      '미라칸(밀라네제+컨트리)을 많이 추천해요. 소스는 기념품으로도 팔아요.',
    ],
    watch: ['소스가 세서 호불호가 갈려요. 면이 더 쫄깃했으면 했다는 의견도 있어요.'],
    sources: [
      wl('1394758'),
      {
        label: '타베로그 후기',
        url: 'https://tabelog.com/en/aichi/A2301/A230103/23000487/dtlrvwlst/',
      },
    ],
    checked: READ,
  },
  'torigin-honten': {
    good: [
      '그날 아침 들여온 나고야 코친으로 만드는 전골·사시미 모둠이 대표 메뉴예요.',
      '사카에역에서 걸어서 2분. 꼬치·데바사키·오야코동도 있어요.',
    ],
    watch: [
      '저녁 코스는 1인 5,000~6,000엔 선이에요.',
      '개인 후기는 적어요. 이름이 비슷한 다른 도리긴 가게와 헷갈리지 마세요.',
    ],
    sources: [
      { label: '나고야시 관광 안내', url: 'https://nagoya-info.jp/en/gourmet/detail/2' },
      { label: '타베로그', url: 'https://tabelog.com/en/aichi/A2301/A230103/23000365/' },
    ],
    checked: READ,
  },
  'donki-sakae': {
    good: [
      '과자·화장품 기념품이 싸서 몇 개만 사려다 가방 가득 나왔다는 후기가 많아요.',
      '여권을 보여 주면 면세가 돼요.',
    ],
    watch: [
      '좁고 물건이 빽빽해 정신없다는 후기가 있어요. 층마다 계산대가 따로예요.',
      '여행 중 먹을 음식은 면세로 사지 말고 따로 계산하라는 조언이 있어요.',
    ],
    sources: [
      wl('3426631'),
      {
        label: 'LIVE JAPAN 안내',
        url: 'https://livejapan.com/en/in-tokyo/in-pref-other/in-pref-aichi/spot-lj0131473/',
      },
    ],
    checked: READ,
  },
  'matsuzakaya-nagoya': {
    good: [
      '지하 식품관(데파치카)과 포켓몬센터가 볼거리라는 후기가 많아요.',
      '야바초역과 바로 이어져요. 외국인은 여권을 내면 할인 쿠폰을 준대요.',
    ],
    watch: ['위층은 차분한 옛 백화점 느낌이라 젊은 층은 지하·포켓몬만 본다는 의견이에요.'],
    sources: [
      wl('146961'),
      { label: '공식 외국인 안내', url: 'https://www.matsuzakaya.co.jp/nagoya/inbound/en/' },
    ],
    checked: READ,
  },
  'houraiken-matsuzakaya': {
    good: [
      '장어가 기름지고 부드러워 맛있었다는 칭찬이 많아요.',
      '백화점 안이라 기다리는 동안 쇼핑하며 시간을 보냈다는 후기가 있어요.',
    ],
    watch: [
      '11시쯤 갔는데도 1시간 정도 기다렸다는 후기가 있어요 (2024년 11월).',
      '양념이 조금 짜고 값이 비싸다는 의견도 있어요.',
      '지하 매장은 포장 전용이에요. 줄이 길면 포장도 방법이에요.',
    ],
    sources: [
      { ...wl('1538907'), label: 'Wanderlog 후기 (마쓰자카야점)' },
      { label: 'ぐるなび 후기', url: 'https://gurunavi.com/en/n010000/rev/rst' },
    ],
    checked: READ,
  },
  knot: {
    good: [
      '주인 부부가 친절하고, 머리를 써서 푸는 문제(루트)가 재밌다는 평이 많아요.',
      '처음 온 사람에게 규칙·기술을 짧게 알려 줘서 초보도 괜찮대요.',
    ],
    watch: [
      '50년 된 목조 건물을 고친 작은 짐이에요. 큰 체육관 같은 규모는 아니에요.',
      '후기 대부분이 몇 년 전 글이라 요금·시간은 공식 사이트 기준으로 보세요.',
    ],
    sources: [
      { label: 'Activity Japan 소개', url: 'https://en.activityjapan.com/publish/feature/8600' },
      { label: 'More Than Relo 후기', url: 'https://morethanrelo.com/en/bouldering-nagoya/' },
    ],
    checked: READ,
  },
  kirin: {
    good: [
      '마지막에 생맥주 3잔 시음이 하이라이트, 갓 만든 맥주가 맛있다는 후기가 많아요.',
      '보리를 씹어 보고 홉 향을 맡는 체험이 재밌었다는 말이 있어요.',
      '일본어를 몰라도 즐길 수 있었다는 후기가 있어요 (통역 안내 있음).',
    ],
    watch: [
      '공식 사이트 예약 필수예요. 비와지마역 동쪽 출구에서 무료 셔틀(약 10분).',
      '운전자·20세 미만은 소프트드링크만 줘요.',
    ],
    sources: [
      { label: 'trvlogue 방문기', url: 'https://www.trvlogue.com/en/nagoya-kirin-beer-factory' },
      wl('3881704'),
    ],
    checked: READ,
  },
  'shirakawago-tour': {
    good: [
      '눈 덮인 마을이 그림책 같았다는 후기가 많아요.',
      '가이드·기사님이 친절하고, 나고야역 집합 때 깃발을 들고 있어 찾기 쉬웠대요.',
    ],
    watch: [
      '마을 자유 시간은 2시간 안팎이에요. 전망대는 오르막 20분 또는 셔틀버스.',
      '폭설 날엔 고속도로·마을 입구가 막혀 오래 걸렸다는 후기가 있어요.',
      '버스 주차장·입구 다리가 많이 붐빈다는 말이 있어요. 점심 포함인지 확인하세요.',
    ],
    sources: [
      {
        label: 'VELTRA 겨울 투어 후기',
        url: 'https://www.veltra.com/en/asia/japan/aichi/ctg/203749:achiwintertours/reviews/page:7',
      },
      {
        label: 'VELTRA 시라카와고 투어 후기',
        url: 'https://www.veltra.com/en/asia/japan/aichi/ctg/197458:shirakawago/reviews/page:2',
      },
    ],
    checked: READ,
  },
};
