/**
 * My ranking of the places for this January trip, with why (사용자 2026-12-10 "추천순위").
 * Opinion, not a sourced fact: weighs how unique it is to Nagoya·Hida, how it holds up in the
 * cold (indoor scores), and how easy it is to fit in. Lower n = more recommended.
 * Food is ranked in the same list so 맛집 show up too.
 */
export const PLACE_RANKS: Record<string, { n: number; why: string }> = {
  shirakawago: {
    n: 1,
    why: '눈 덮인 갓쇼 마을은 겨울에만 보는 풍경이에요. 이번 여행의 하이라이트.',
  },
  'nagoya-castle': {
    n: 2,
    why: '나고야 하면 바로 여기. 복원된 혼마루 어전의 금빛 장식이 압권이에요.',
  },
  horaiken: { n: 3, why: '나고야 명물 히쓰마부시를 원조 격 가게에서. 줄이 길어 오픈 시간 추천.' },
  'gero-onsen': { n: 4, why: '일본 3대 명천. 거리 곳곳 족욕만 해도 추운 날 몸이 풀려요.' },
  yuamiya: { n: 5, why: '가게 앞 무료 족욕에 앉아 소프트크림. 엄마랑 걷다 쉬기에 제일 좋아요.' },
  atsuta: { n: 6, why: '숲길이 평지라 걷기 편하고, 장어덮밥·키시멘 맛집과 묶기 좋아요.' },
  'komeda-unimall': { n: 7, why: '나고야식 모닝(커피 시키면 토스트 무료). 아침 한 끼로 가볍게.' },
  'railway-park': { n: 8, why: '신칸센·리니어 실물이 가득한 실내 박물관. 추운 날 반나절 알차요.' },
  osu: { n: 9, why: '먹거리·잡화·중고가 섞인 골목. 걷다 먹다 하기 좋은 오후 코스.' },
  yabaton: { n: 10, why: '미소카츠 대표 가게. 진한 된장 소스는 나고야에서만 먹는 맛.' },
  'jr-takashimaya': {
    n: 11,
    why: '역과 이어진 백화점. 지하 식품관 선물 고르기, 엘리베이터·쉴 곳이 많아요.',
  },
  'ogimachi-view': {
    n: 12,
    why: '시라카와고를 한눈에 내려다보는 사진 명소. 마을 가면 꼭 들르세요.',
  },
  'mirai-tower': { n: 13, why: '사카에 한가운데 전망대. 저녁 먹고 야경 보기 딱 좋아요.' },
  'donki-sakae': {
    n: 14,
    why: '과자·화장품·약을 한 번에, 면세도 돼요. 24시간이라 저녁 먹고 들르기 좋아요.',
  },
  'toyota-museum': { n: 15, why: '기계가 실제로 돌아가는 시연이 많아 지루하지 않은 실내 코스.' },
  'yamachan-honten': { n: 16, why: '후추 팍팍 데바사키에 맥주 한 잔. 나고야 저녁의 정석.' },
  oasis21: {
    n: 17,
    why: '유리 지붕 "물의 우주선" 야경. 미라이 타워 바로 옆이라 같이 보기 좋아요.',
  },
  'matsuzakaya-nagoya': {
    n: 18,
    why: '사카에 백화점 지하에서 나고야 과자 선물. 히쓰마부시 가게도 이 건물 안.',
  },
  bonbon: {
    n: 19,
    why: '쇼와 시대 그대로인 다방. 싼 케이크에 커피 한 잔, 엄마가 좋아하실 분위기.',
  },
  'yamamotoya-matsuzakaya': {
    n: 20,
    why: '꼬들한 면의 미소니코미 우동. 추운 날 저녁에 특히 좋아요.',
  },
  'miya-kishimen': { n: 21, why: '아쓰타 신궁 안 키시멘. 참배하고 가볍게 한 그릇.' },
  'tokugawa-museum': {
    n: 22,
    why: '오와리 도쿠가와 가문의 보물. 정원(도쿠가와엔)과 같이 보면 좋아요.',
  },
  noritake: { n: 23, why: '붉은 벽돌 정원과 그릇 아웃렛. 나고야역에서 걸어갈 수 있어요.' },
  'wada-house': { n: 24, why: '안까지 들어가 볼 수 있는 큰 갓쇼 가옥. 마을 생활이 그려져요.' },
  'science-museum': { n: 25, why: '세계 최대급 플라네타리움. 예약제라 시간 맞추면 만족도 높아요.' },
  'gero-gassho': { n: 26, why: '게로에서 갓쇼 가옥을 가볍게. 시라카와고 못 가면 대신.' },
  aquarium: { n: 27, why: '범고래·돌고래가 있는 큰 수족관. 실내라 날씨 상관없어요.' },
  'maruya-jr': {
    n: 28,
    why: '나고야역 안 히쓰마부시. 마지막 날 저녁이나 짐 들고 이동할 때 좋아요.',
  },
  'torigin-honten': { n: 29, why: '나고야 코친 닭요리로 저녁 한잔. 사카에역 바로 앞.' },
  'torikai-esca': { n: 30, why: '진한 코친 오야코동. 나고야역에서 빠르게 한 끼.' },
  'yokoi-sumiyoshi': {
    n: 31,
    why: '나고야에서만 먹는 앙카케 스파게티. 호불호는 있지만 경험 삼아.',
  },
};
