import type { Trip } from './plan.ts';
import { STAYS, STAY_NIGHTS } from './stays.ts';

/**
 * The Nagoya trip with mom. This repo is public: never put booking numbers, names or
 * contact details here. Only booked things are `fixed`; the rest are course candidates still being decided.
 * Swap options hang off the time slot they replace (tap the time in the app to see them).
 */
export const NAGOYA_2027: Trip = {
  id: 'nagoya-2027',
  emoji: '♨️',
  title: '나고야',
  subtitle: '나고야 · 게로 온천 4박 5일',
  stays: {
    nights: STAY_NIGHTS,
    list: STAYS,
  },
  // 예약 (사용자 2026-12-14 채팅·캡처). 예약번호는 레포에 두지 않는다: 사용자가 앱에서 넣는다.
  bookings: [
    {
      id: 'flight',
      kind: 'flight',
      title: '트리니티항공 인천 ↔ 나고야 왕복',
      what: '항공권',
      from: '2027-01-12',
      to: '2027-01-16',
      fromTime: '08:00',
      toTime: '10:55',
      detail: '가는 편 1/12 08:00 인천 · 오는 편 1/16 10:55 나고야',
      // 아고다 캡처(2026-12-14)의 1/12 인천→나고야 편도 1인 예상 요금 207,004~216,126원. 트리니티 칸은
      // 잘려 안 보여서 다른 항공사 값으로 어림: 약 21만 × 2명 × 왕복.
      estimate: {
        krw: 840000,
        basis: '같은 날 다른 항공사 편도 1인 약 21만 원 × 2명 × 왕복으로 어림 (아고다 화면)',
      },
    },
    {
      id: 'apa',
      kind: 'stay',
      title: '아파 호텔 나고야에키마에',
      what: '숙소 (첫 2박)',
      from: '2027-01-12',
      to: '2027-01-14',
      fromTime: '15:00',
      toTime: '10:00',
      detail: '트윈룸 (금연) · 아고다',
      // Hotels.com 트윈 1박 약 50달러(다른 날짜), Expedia 1월 1박 AU$95 표시 → 2박 약 16만 원으로 어림.
      estimate: {
        krw: 160000,
        basis: '다른 날짜 트윈 1박 약 50~60달러 × 2박으로 어림 (Hotels.com·Expedia)',
      },
      night: 'nagoya',
      stayId: 'apa-ekimae',
    },
    {
      id: 'hida-5',
      kind: 'train',
      title: '특급 히다 5호 나고야 → 게로',
      what: '기차 (갈 때)',
      from: '2027-01-14',
      to: '2027-01-14',
      fromTime: '09:39',
      toTime: '11:29',
      // JR-WEST ONLINE TRAIN RESERVATION 예약 완료 메일 (2026-12-15). 예약번호는 메일에.
      detail: '6호차 7번 A·B석 · 지정석 어른 2명 · JR-WEST 온라인 예약 (VISA)',
      paid: {
        jpy: 9880,
        basis: '결제 9,000엔 (1인 4,500엔) + 처음 산 자유석 표 환불 수수료 880엔 · 메일 2026-12-15',
      },
      steps: [
        '9:15 호텔 체크아웃 → 나고야역으로 걸어가요 (호텔이 역 바로 앞)',
        '개찰구 밖 "e5489" 표시가 있는 지정석 발매기(指定席券売機)나 매표소로 가요. 개찰구 안 발매기에서는 안 돼요',
        '화면에서 한국어(또는 English) → 예약한 티켓 받기 → 결제한 VISA 실물 카드를 넣고 인증번호 4자리 (삼성페이 같은 앱 카드는 안 돼요)',
        '갈 때·올 때 표가 같이 나와요: 승차권 + 특급권. 1/15 올 때 표도 이때 다 받아 두세요',
        '개찰구에 승차권과 특급권을 겹쳐 넣고 지나가요. 나온 표는 꼭 다시 챙겨요 (게로에서 내릴 때 또 넣어요)',
        '전광판에서 "特急 ひだ 5号 高山" 승강장 확인 → 바닥의 "6号車" 표시 앞에 서요',
        '6호차 7번 A·B석. 진행 방향 왼쪽 창가(A)가 히다강·설경 쪽이에요',
      ],
      links: [
        {
          label: '기차 예약 확인·변경·환불',
          url: 'https://e5489.jr-odekake.net/e5489/ibpc/CBRsvSearchExternalPC?LANG=kr',
        },
        {
          label: '기차표 받는 법 (수령 역·발매기)',
          url: 'https://www.westjr.co.jp/global/kr/howto/train-reservation/receive/',
        },
      ],
    },
    {
      id: 'hida-6',
      kind: 'train',
      title: '특급 히다 6호 게로 → 나고야',
      what: '기차 (올 때)',
      from: '2027-01-15',
      to: '2027-01-15',
      fromTime: '10:27',
      toTime: '12:04',
      detail: '8호차 8번 C·D석 · 지정석 어른 2명 · JR-WEST 온라인 예약 (VISA)',
      paid: { jpy: 9400, basis: '결제 9,400엔 (1인 4,700엔) · 메일 2026-12-15' },
      steps: [
        '표는 1/14 나고야역에서 갈 때 표와 같이 받아 둬요 (못 받았으면 게로역 창구에서, 같은 카드 + 인증번호)',
        '9:40 체크아웃 → 숙소 셔틀로 게로역 (셔틀은 10:00까지, 걸으면 10분)',
        '개찰구에 승차권 + 특급권을 겹쳐 넣고 들어가요',
        '8호차 8번 C·D석. 올 때는 오른쪽 창가(D)가 강 쪽이에요',
        '12:04 나고야 도착. 내릴 때 개찰구에 표를 넣으면 회수돼요',
      ],
      links: [
        {
          label: '기차 예약 확인·변경·환불',
          url: 'https://e5489.jr-odekake.net/e5489/ibpc/CBRsvSearchExternalPC?LANG=kr',
        },
        {
          label: '기차표 받는 법 (수령 역·발매기)',
          url: 'https://www.westjr.co.jp/global/kr/howto/train-reservation/receive/',
        },
      ],
    },
    {
      id: 'fugaku',
      kind: 'stay',
      title: '게로 온센 후가쿠',
      what: '숙소 (게로 1박)',
      from: '2027-01-14',
      to: '2027-01-15',
      fromTime: '15:00',
      toTime: '10:00',
      detail:
        '화실 (프라이빗 욕실) · 1박 2식, 저녁은 방에서 · 아고다 비회원 예약 · 1/5 자동 결제 · 1/7 전 무료 취소 (그 뒤 50%, 1/12부터 환불 불가) · 입탕세는 숙소에서',
      // 아고다 예약 화면(2026-12-14): 총 JPY 39,653, 1/5 환율로 원화 결제. 사용자 "약 32만 원".
      estimate: {
        krw: 326402,
        basis: '아고다 예약할 때 보인 총액 (JPY 39,653, 1/5 환율로 원화 결제)',
      },
      night: 'gero',
      stayId: 'fugaku',
    },
  ],
  packing: [
    { id: 'passport', text: '여권', why: '남은 유효기간도 확인' },
    { id: 'booking', text: '항공권·숙소 예약 화면 캡처', why: '데이터가 안 될 때 대비' },
    { id: 'yen', text: '엔화 현금 조금', why: '카드가 안 되는 곳 대비' },
    { id: 'card', text: '해외 결제 되는 카드' },
    { id: 'data', text: '일본 데이터 (eSIM·유심·포켓와이파이)' },
    { id: 'plug', text: '콘센트 어댑터(돼지코)·보조배터리', why: '일본은 11자 콘센트' },
    { id: 'warm', text: '두꺼운 외투·장갑·목도리', why: '1월 여행' },
    { id: 'shoes', text: '미끄럽지 않은 신발', why: '시라카와고 눈길' },
    { id: 'meds', text: '상비약 · 평소 드시는 약' },
    { id: 'onsen', text: '온천용 작은 수건·갈아입을 옷', why: '게로 온천' },
    { id: 'coins', text: '동전 지갑' },
    { id: 'bag', text: '접는 장바구니', why: '쇼핑 봉투는 대부분 유료' },
  ],
  days: [
    {
      date: '2027-01-12',
      minutes: 420,
      start: '13:00',
      title: '나고야 도착 · 나고야성 · 사카에',
      plan: [
        {
          time: '08:00',
          title: '인천 → 나고야(주부 국제공항)',
          kind: 'flight',
          fixed: true,
        },
        {
          time: '10:00',
          title: '도착, 메이테츠 μSKY로 나고야역',
          note: '공항에서 나고야역까지 약 30분',
          kind: 'train',
          map: 'Chubu Centrair International Airport',
        },
        {
          time: '12:00',
          title: '아파 호텔에 짐 맡기고 점심',
          note: '체크인은 15:00부터라 프런트에 짐만 먼저 맡겨요',
          kind: 'food',
        },
        {
          time: '13:30',
          title: '나고야성',
          place: 'nagoya-castle',
          kind: 'sight',
          map: 'Nagoya Castle',
          optionsWhen:
            '나고야성이 1시간 안팎으로 일찍 끝나면, 사카에로 바로 넘어가거나 성 근처에 들렀다 가요.',
          options: [
            {
              id: 'd1-kinshachi',
              label: 'A',
              title: '킨샤치 요코초 (金シャチ横丁)',
              pick: '성 바로 옆에서 간식 먹고 쉬기',
              detail:
                '나고야성 정문·동문 앞 먹거리·기념품 거리예요. 성 관람 직후 걷기 부담 없이 나고야 명물 간식이나 말차 디저트를 먹으며 쉬어 가기 좋아요.',
              access: '나고야성 정문·동문 바로 앞',
              map: 'Kinshachi Yokocho Nagoya',
              tags: ['food', 'walk'],
            },
            {
              id: 'd1-tokugawa',
              label: 'B',
              title: '도쿠가와엔 & 도쿠가와 미술관',
              pick: '조용한 일본 정원과 국보 전시',
              detail:
                '조용한 일본식 정원을 산책하고, 오와리 도쿠가와 가문의 유물·도검 전시를 볼 수 있어요. 차분하게 둘러보기 좋아요.',
              access: '나고야성에서 택시·버스로 10분',
              map: 'Tokugawa Art Museum',
              tags: ['walk', 'indoor'],
            },
            {
              id: 'd1-hisaya',
              label: 'C',
              title: '히사야오도리 파크 & 미츠코시·마쓰자카야 백화점',
              pick: '사카에에 일찍 가서 따뜻하게 쉬기',
              detail:
                '오아시스 21 바로 옆 공원형 쇼핑몰이에요. 칼바람이 불면 백화점 지하 식품관이나 카페에서 따뜻하게 쉬다가, 해 질 시간에 맞춰 타워에 올라가요.',
              access: '오아시스 21 바로 옆',
              map: 'Hisaya-odori Park',
              tags: ['indoor', 'shop', 'food'],
            },
          ],
        },
        {
          time: '16:00',
          title: '사카에 · 오아시스 21',
          place: 'oasis21',
          kind: 'sight',
          map: 'Oasis 21 Nagoya',
        },
        {
          time: '17:00',
          title: '미라이 타워에서 해 질 녘 야경',
          place: 'mirai-tower',
          note: '1월 해 지는 시간은 오후 5시쯤',
          kind: 'sight',
          map: 'Chubu Electric Power MIRAI TOWER',
        },
        {
          time: '18:30',
          title: '저녁 (사카에)',
          note: '데바사키·미소니코미 같은 나고야 명물로',
          kind: 'food',
        },
      ],
    },
    {
      date: '2027-01-13',
      area: 'shirakawa',
      // Rough guess: bus tours reach the village late morning and leave mid-afternoon.
      start: '10:30',
      minutes: 270,
      title: '시라카와고 버스투어',
      plan: [
        {
          time: '08:00',
          title: '나고야역에서 버스투어 출발',
          note: '집합 시간·장소는 투어 예약에서 확인',
          kind: 'bus',
          map: 'Nagoya Station',
        },
        {
          time: '',
          title: '시라카와고 눈 덮인 갓쇼즈쿠리 마을 산책',
          place: 'shirakawago',
          kind: 'sight',
          map: 'Shirakawa-go',
        },
        {
          time: '18:00',
          title: '나고야역 도착',
          note: '도로 사정에 따라 오후 6시 전후',
          kind: 'bus',
          optionsWhen: '버스가 오후 6시 전후로 일찍 나고야역에 도착하면 골라요.',
          options: [
            {
              id: 'd2-midland',
              label: 'A',
              title: '미들랜드 스퀘어 스카이 프롬나드',
              pick: '나고야역 바로 앞 360도 야경',
              detail:
                '나고야역 바로 앞 최고층(44~46층) 전망대예요. 1일 차에 미라이 타워를 안 갔다면 저녁 먹기 전후로 여기서 야경을 편하게 봐요.',
              access: '나고야역 바로 앞',
              map: 'Midland Square Sky Promenade',
              tags: ['view', 'indoor'],
            },
            {
              id: 'd2-esca',
              label: 'B',
              title: '루센트 애비뉴 & 에스카(ESCA) 지하상가',
              pick: '밖에 안 나가고 밥·기념품·드럭스토어',
              detail:
                '나고야역 지하로 이어진 상점가예요. 추운 밤에 밖으로 나가지 않고도 명물 식당, 기념품 가게, 드럭스토어를 한 번에 해결해요.',
              access: '나고야역 지하 연결',
              map: 'ESCA Nagoya',
              tags: ['indoor', 'shop', 'food'],
            },
            {
              id: 'd2-shikemichi',
              label: 'C',
              title: '시케미치(四間道) 거리',
              pick: '조명 은은한 옛 창고 거리 밤 산책',
              detail:
                '에도 시대 창고가 남아 있는 거리예요. 밤에는 조명이 은은하고 조용해서 저녁 먹고 가볍게 걷기 좋아요.',
              access: '나고야역에서 걸어서 10~15분',
              map: 'Shikemichi Nagoya',
              tags: ['walk'],
            },
          ],
        },
        {
          time: '18:30',
          title: '저녁 (나고야역)',
          note: '역 지하·역 안 가게라 투어 끝나고 바로',
          kind: 'food',
        },
      ],
    },
    {
      date: '2027-01-14',
      area: 'gero',
      start: '13:00', // after arriving (히다 5호 11:29) and lunch
      minutes: 120,
      title: '게로 온천 1박 · 후가쿠',
      // 다시 짬 #487 (사용자 2026-12-14 "너무너무 부실"). 확인 2026-12-14: 후가쿠 시간·탕은 숙소
      // 예약 페이지(489ban)·기후 관광, 히다 열차는 JR 시간표(#471), 족욕·분천지는 기후 관광·국토교통성.
      plan: [
        {
          time: '07:30',
          title: '아침 · 호텔 조식 (아파 호텔)',
          note: '호텔 조식을 먹고 짐을 챙겨요 (사용자 2026-12-15 "호텔조식이있는데"). 9:15쯤 체크아웃해요.',
          kind: 'food',
          area: 'nagoya',
        },
        {
          time: '09:15',
          title: '체크아웃 · 나고야역으로',
          note: '아파 호텔 나고야에키마에 체크아웃은 10:00까지지만 기차가 9:39라 9:15에 나가요. 역 바로 앞이라 걸어서 금방이에요. 역에서 간식·음료를 사서 타요.',
          kind: 'stay',
          area: 'nagoya',
          map: '名古屋駅',
        },
        {
          time: '09:39',
          title: '특급 히다 5호 나고야 → 게로 (11:29 도착)',
          note: '✅ 예약 완료: 6호차 7번 A·B석 (지정석, 2명 9,000엔, 2026-12-15). 표는 나고야역 개찰구 밖 지정석 발매기에서 결제한 VISA 실물 카드 + 인증번호 4자리로 받아요 (올 때 표도 같이). 1시간 50분. 진행 방향 왼쪽(A·B석)이 히다강 쪽이라 설경이 잘 보여요. 지정석 예약 (#471). 사용자 2026-12-15 "일찍 가서 짐 맡길 수 있으면 9시 40분 차".',
          kind: 'train',
          map: '名古屋駅',
        },
        {
          time: '11:30',
          title: '게로역 → 숙소까지 걸어서 짐 맡기기',
          note: '숙소 안내는 짐 12:30부터라, 11:45쯤 맡겨도 되는지 메일로 물어봤어요 (2026-12-15). 안 되면 게로역 코인 로커에 넣고 점심 먹어요. 역에서 걸어서 10분, 무료 셔틀은 14:20부터라 이때는 없어요. 눈이 많이 오거나 짐이 무거우면 역 앞 택시(차로 3분).',
          kind: 'train',
          map: 'Gero Station',
        },
        {
          time: '12:00',
          // Shown as a stop, not a "pick it" suggestion: lunch is part of the day (#487 screen check).
          title: '점심 · 히다규 버거 (바덴바덴)',
          note: '역에서 걸어서 3분, 스이메이칸 호텔 안이라 따뜻해요. 히다규 100% 버거는 점심 한정 하루 20개라 짐 맡기고 바로 가요 (점심 11:00–14:00 L.O., 수요일 휴무라 목요일은 열어요). 다 팔렸으면 히다규 함박이나, 온천가에서 히다규 꼬치(오가와야 카나레)를 먹어요.',
          kind: 'food',
          map: '水明館 バーデンバーデン',
          minutes: 60,
        },
        {
          time: '13:00',
          title: '오후 · 날씨 보고 하나 골라요',
          kind: 'sight',
          minutes: 120,
          note: 'A 갓쇼무라 (맑을 때) · B 온천가 족욕 투어 + 간식 (천천히) · C 시라사기노유 (너무 추울 때). 아래 "갈아탈 옵션 보기"에서 자세히 봐요.',
          map: '下呂温泉街',
          optionsWhen:
            '점심 뒤 13:00부터 체크인(15:00)까지 2시간이에요. 온천 박물관은 목요일 휴관이라 뺐어요.',
          options: [
            {
              id: 'd3-gassho',
              label: 'A',
              title: '게로 온천 갓쇼무라 (合掌村)',
              pick: '맑거나 눈 올 때, 갓쇼 가옥 마을 산책 (1시간 반)',
              detail:
                '시라카와고의 갓쇼 가옥을 옮겨 지은 마을이에요. 눈 덮인 지붕 사이를 평지로 걷고, 마을 안 족욕에서 쉬어요. 8:30–17:00 (입장 16:30까지), 어른 800엔. 길이 미끄러울 수 있어 미끄럼 방지 신발이 좋아요.',
              access: '게로역 앞 노히버스 약 6분 (걸으면 20분 오르막)',
              map: '下呂温泉合掌村',
              tags: ['walk', 'view'],
            },
            {
              id: 'd3-streets',
              label: 'B',
              title: '온천가 족욕 투어 + 간식',
              pick: '천천히 걷고 자주 쉬고 싶을 때',
              detail:
                '온천가에 무료 족욕이 7곳 있어요. 유아미야 족욕에 앉아 온천 달걀 소프트 → 오가와야 카나레 히다규 꼬치 → 사기노 족욕(24시간, 무료). 짧게 걷고 앉아 쉬는 코스라 엄마도 편해요. 온센지는 계단이 173개라 컨디션이 좋을 때만 가요.',
              access: '게로역에서 걸어서 7~10분, 다 걸어서 다녀요',
              map: '下呂温泉街',
              tags: ['walk', 'food'],
            },
            {
              id: 'd3-shirasagi',
              label: 'C',
              title: '시라사기노유 (공영 온천) 에서 몸 녹이기',
              pick: '너무 춥거나 눈·비가 많이 올 때',
              detail:
                '온천가 한가운데 공영 대욕장이에요. 10:00–21:00, 어른 430엔. 수요일 휴무라 목요일은 열어요. 따뜻하게 몸을 녹인 뒤 14:30 송영 버스로 숙소에 가요.',
              access: '게로역에서 걸어서 약 10분',
              map: '下呂温泉 白鷺の湯',
              tags: ['indoor'],
            },
          ],
        },
        {
          time: '15:00',
          title: '후가쿠 체크인',
          note: '역 → 숙소 무료 송영은 14:30~19:35, 미리 요청해요 (걸어서도 10분). 체크인 15:00~18:30, 체크아웃 다음 날 10:00. 원천을 그대로 흘려보내는 전세탕이 있으니 엄마랑 둘이 쓸 시간을 체크인할 때 물어봐요.',
          kind: 'stay',
          map: '下呂温泉 冨岳',
          minutes: 30,
        },
        {
          time: '16:00',
          title: '해 질 녘 온천 · 전망 대욕장',
          map: '下呂温泉 冨岳',
          note: '전망 대욕장·노천탕에서 히다강이 내려다보여요. 저녁 먹기 전 해 질 무렵에 한 번, 유카타로 갈아입고 쉬어요.',
          kind: 'sight',
          minutes: 60,
        },
        {
          time: '17:30',
          title: '료칸 저녁 (방에서)',
          minutes: 90,
          note: '저녁은 방에서, 17:30~19:00 사이에 시작해야 해요 (늦으면 저녁이 안 나와요). 히다규는 호바미소 구이나 샤부샤부 중 골라요',
          kind: 'food',
        },
        {
          time: '19:30',
          title: '밤 산책 · 강변 족욕 (분천지)',
          note: '히다강 강변의 분천지(噴泉池)는 이제 족욕만 돼요, 무료. 숙소에서 가까워요. 유카타 위에 숙소 겉옷(단젠)을 꼭 입어요. 추우면 숙소 온천으로 바로. 겨울 불꽃놀이(花火物語)는 토요일에만 해서 이날(목요일)은 없어요.',
          kind: 'sight',
          map: '噴泉池 下呂',
          minutes: 40,
        },
        {
          time: '20:30',
          title: '자기 전 온천 · 전세탕',
          map: '下呂温泉 冨岳',
          note: '예약해 둔 전세탕에서 엄마랑 둘이 느긋하게. 다음 날 아침 일찍 또 들어가요.',
          kind: 'sight',
          minutes: 60,
        },
      ],
    },
    {
      date: '2027-01-15',
      start: '12:30', // back in Nagoya at noon, then lunch
      minutes: 510,
      title: '나고야 복귀 · 오스 상점가',
      plan: [
        {
          time: '07:00',
          title: '아침 온천 · 전망 대욕장',
          map: '下呂温泉 冨岳',
          note: '아침 김이 오르는 히다강을 보며 한 번 더. 게로 온천은 매끈한 알칼리 온천이에요.',
          kind: 'sight',
          area: 'gero',
          minutes: 30,
        },
        {
          time: '07:30',
          title: '료칸 조식',
          note: '조식은 07:30~08:30 (후가쿠 예약 페이지, 2026-12-14 확인). 늦지 않게 7시 반에.',
          kind: 'food',
          area: 'gero',
          minutes: 60,
        },
        {
          time: '09:40',
          title: '체크아웃 · 송영으로 게로역',
          note: '체크아웃은 10:00이에요. 역까지 송영은 미리 시간을 말해 두고, 걸으면 10분. 역 앞에서 기념품(게로 푸딩 등)을 사도 돼요.',
          kind: 'stay',
          area: 'gero',
          map: 'Gero Station',
          minutes: 30,
        },
        {
          time: '10:27',
          title: '특급 히다 6호 게로 → 나고야 (12:04 도착)',
          note: '✅ 예약 완료: 8호차 8번 C·D석 (지정석, 2명 9,400엔, 2026-12-15). 표는 1/14 나고야역에서 갈 때 표와 같이 뽑아 두면 편해요. 오는 길엔 오른쪽(D·C석)이 강 쪽이에요. 지정석은 12/15 10:00 발매 (#471).',
          kind: 'train',
        },
        {
          time: '12:00',
          title: '점심 · 히쓰마부시 (장어덮밥)',
          place: 'houraiken-matsuzakaya',
          note: '사용자 요청(2026-12-10). 금요일이라 사카에 마쓰자카야점이 열고(화요일만 휴무), 오스 상점가까지 한 정거장이라 동선이 짧아요.',
          kind: 'food',
          map: 'あつた蓬莱軒 松坂屋店',
        },
        {
          time: '13:30',
          title: '오스 상점가',
          place: 'osu',
          note: '취향 따라 1시간에도, 3시간에도 끝나요',
          kind: 'sight',
          map: 'Osu Shopping Street Nagoya',
          optionsWhen: '오스 상점가가 일찍 끝나면 골라요.',
          options: [
            {
              id: 'd4-noritake',
              label: 'A',
              title: '노리타케의 숲 & 이온몰 노리타케 가든',
              pick: '그릇 구경과 쇼핑, 만족도 높아요',
              detail:
                '일본 도자기 브랜드 노리타케의 복합 문화 공간이에요. 붉은 벽돌 건물과 식기 아웃렛 구경, 바로 옆 이온몰(츠타야 서점 포토존)까지 쇼핑과 휴식을 한 번에 해요.',
              access: '나고야역에서 걸어서 12~15분',
              map: 'Noritake Garden',
              tags: ['indoor', 'shop'],
            },
            {
              id: 'd4-atsuta',
              label: 'B',
              title: '아쓰타 신궁 (熱田神宮)',
              pick: '평평한 숲길 산책 + 장어덮밥·키시멘',
              detail:
                '울창한 삼나무 숲길이 평지라 걷기 편해요. 바로 앞에 장어덮밥 본점(아츠타 호라이켄)과 키시멘 맛집(미야 키시멘)이 있어 식사와 묶기 좋아요.',
              access: '오스 상점가에서 지하철 메이조선 10분',
              map: 'Atsuta Jingu',
              tags: ['walk', 'food'],
            },
            {
              id: 'd4-toyota',
              label: 'C',
              title: '도요타 산업기술 기념관',
              pick: '추울 때, 기계가 움직이는 실내 박물관',
              detail:
                '기계가 실제로 움직이는 시연이 많아 지루하지 않아요. 추위를 피해서 1시간 30분 정도 알차게 보내기 좋아요.',
              access: '노리타케의 숲 근처',
              map: 'Toyota Commemorative Museum of Industry and Technology',
              tags: ['indoor'],
            },
          ],
        },
        {
          time: '18:30',
          title: '저녁',
          note: '오스·사카에 쪽 나고야 명물로',
          kind: 'food',
        },
      ],
    },
    {
      date: '2027-01-16',
      minutes: 0,
      title: '집으로',
      plan: [
        {
          time: '07:50',
          title: '메이테츠 나고야역 → 공항 (μSKY)',
          note: '공항까지 약 30분',
          kind: 'train',
          map: 'Meitetsu Nagoya Station',
        },
        {
          time: '08:55',
          title: '공항 도착 (출발 2시간 전)',
          kind: 'flight',
        },
        {
          time: '10:55',
          title: '나고야 → 인천',
          kind: 'flight',
          fixed: true,
          map: 'Chubu Centrair International Airport',
        },
      ],
    },
  ],
};
