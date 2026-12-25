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
  // 내 구글맵 저장 목록 (#452, 종류별로 나눔 #778, 2026-12-25 Claude가 PC 브라우저로 저장). 숙소는 예약한 곳만. 비공개라 다른 사람은 못 봐요.
  googleLists: [
    {
      kind: '맛집',
      icon: '🍜',
      name: '나고야 맛집',
      url: 'https://www.google.com/maps/@35.17,136.9,11z/data=!4m3!11m2!2snFGGqqnuTOz0-lJMJYLQtw!3e3',
      count: 24,
    },
    {
      kind: '카페',
      icon: '☕',
      name: '나고야 카페',
      url: 'https://www.google.com/maps/@35.17,136.9,11z/data=!4m3!11m2!2sgXTA5Yeb_FRul5nsqM_YmQ!3e3',
      count: 8,
    },
    {
      kind: '여행지',
      icon: '🏯',
      name: '나고야 여행지',
      url: 'https://www.google.com/maps/@35.17,136.9,11z/data=!4m3!11m2!2sj6XTmtsy0H3YHnf6wtW7Gg!3e3',
      count: 34,
    },
    {
      kind: '숙소',
      icon: '🏨',
      name: '나고야 숙소 (예약함)',
      url: 'https://www.google.com/maps/@35.17,136.9,11z/data=!4m3!11m2!2sk0F8rwYv1TDaXmiyHc3Zyw!3e3',
      count: 3,
    },
  ],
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
      charge: { on: '2027-01-12', amount: '¥35,133', card: 'VISA', how: '체크인 때 호텔에서' },
      site: '아고다',
      cancel: { freeUntil: '2027-01-11' },
      kind: 'stay',
      title: '아파 호텔 나고야에키마에',
      what: '숙소 (첫 2박)',
      from: '2027-01-12',
      to: '2027-01-14',
      fromTime: '15:00',
      toTime: '10:00',
      // 아고다 예약 화면 (2026-12-17 확인): 현장 결제, 조식 포함, 1/11까지 무료 취소.
      detail:
        '트윈룸 (금연) 14㎡ · 조식 포함 · 성인 2명 · 아고다 · 체크인 때 호텔에서 35,133엔 결제 (예약한 VISA) · 1/11까지 무료 취소, 1/12부터 환불 불가 · 도시세는 현장에서',
      paid: {
        jpy: 35133,
        basis: '아고다 확정 금액 (2박, 10% 할인 반영) · 체크인 때 호텔에서 결제',
        on: '2027-01-12',
      },
      links: [
        {
          label: '아고다 내 예약 (취소·변경)',
          url: 'https://www.agoda.com/ko-kr/account/bookings.html',
        },
        { label: '호텔 전화 +81-52-433-4011', url: 'tel:+81524334011' },
      ],
      night: 'nagoya',
      stayId: 'apa-ekimae',
    },
    {
      id: 'shirakawa-tour',
      site: '와그',
      kind: 'tour',
      title: '시라카와고 & 히다 다카야마 버스투어',
      what: '버스투어',
      from: '2027-01-13',
      to: '2027-01-13',
      fromTime: '08:50',
      // 와그 바우처 PDF (2026-12-14). 바우처 PDF 링크는 전화번호가 있어 레포에 두지 않는다.
      seat: '어른 2명 · 바우처 QR 보여주고 타요',
      detail: '와그(WAUG) · 점심·입장료 불포함 · 4일 전까지 전액 환불, 3~2일 전 50%',
      estimate: { krw: 90264, basis: '와그 상품 페이지 1인 45,132원 × 2명 (2026-12-15 확인)' },
      steps: [
        '전날(1/12) 저녁 7~9시: 와그에서 출발 시간·장소·차량 번호 메일이 와요. 꼭 확인해요',
        '8:35 호텔에서 나와 나고야역 다이코도리구치(太閤通口) 쪽으로 걸어가요',
        '8:50까지 미니스톱 쓰바키초점(코어 메이에키 빌딩 1층) 앞 도착. 9:00 출발, 늦으면 환불이 안 돼요',
        '가이드에게 와그 앱이나 메일의 바우처 QR을 보여주고 버스에 타요',
        '다카야마에서 산마치 옛 거리 구경 + 점심 (히다규 초밥·꼬치), 점심값은 따로',
        '시라카와고 갓쇼 마을과 시로야마 전망대. 눈길이 미끄러워 미끄럼 방지 신발',
      ],
      links: [
        {
          label: '모임 장소 구글맵',
          url: 'https://www.google.com/maps/search/?api=1&query=%E3%83%9F%E3%83%8B%E3%82%B9%E3%83%88%E3%83%83%E3%83%97+%E5%90%8D%E5%8F%A4%E5%B1%8B%E6%A4%BF%E7%94%BA%E5%BA%97',
        },
        { label: '투어 상품 페이지 (와그)', url: 'https://www.waug.com/ko/activities/155015' },
      ],
    },
    {
      id: 'hida-5',
      site: 'JR서일본',
      kind: 'train',
      title: '특급 히다 5호 나고야 → 게로',
      what: '기차 (갈 때)',
      from: '2027-01-14',
      to: '2027-01-14',
      fromTime: '09:39',
      toTime: '11:29',
      // JR-WEST ONLINE TRAIN RESERVATION 예약 완료 메일 (2026-12-15). 예약번호는 인증번호 없이는 못 씀 (사용자).
      seat: '6호차 7번 A·B석',
      number: '44139',
      detail: '지정석 어른 2명 · JR-WEST 온라인 예약 (VISA)',
      paid: {
        jpy: 9880,
        basis: '결제 9,000엔 (1인 4,500엔) + 처음 산 자유석 표 환불 수수료 880엔 · 메일 2026-12-15',
        on: '2026-12-15',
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
        {
          // 카드 앱에 아직 안 떠도 여기 결제 내역·영수증이 있으면 결제된 것 (2026-12-16)
          label: '카드 결제 확인 (JR 결제 내역·영수증)',
          url: 'https://e5489.jr-odekake.net/e5489/cspc/CBPaymentHistoryPC',
        },
      ],
    },
    {
      id: 'hida-6',
      site: 'JR서일본',
      kind: 'train',
      title: '특급 히다 6호 게로 → 나고야',
      what: '기차 (올 때)',
      from: '2027-01-15',
      to: '2027-01-15',
      fromTime: '10:27',
      toTime: '12:04',
      seat: '8호차 8번 C·D석',
      number: '46487',
      detail: '지정석 어른 2명 · JR-WEST 온라인 예약 (VISA)',
      paid: { jpy: 9400, basis: '결제 9,400엔 (1인 4,700엔) · 메일 2026-12-15', on: '2026-12-15' },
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
        {
          // 카드 앱에 아직 안 떠도 여기 결제 내역·영수증이 있으면 결제된 것 (2026-12-16)
          label: '카드 결제 확인 (JR 결제 내역·영수증)',
          url: 'https://e5489.jr-odekake.net/e5489/cspc/CBPaymentHistoryPC',
        },
      ],
    },
    {
      id: 'fugaku',
      charge: {
        on: '2027-01-05',
        amount: '최대 ¥41,636 (원화 청구)',
        card: '다른 아고다 계정에 등록한 카드',
        how: '자동 결제',
      },
      // 게로 숙소만 아고다 다른 계정으로 예약 (사용자 2026-12-17).
      site: '아고다',
      account: { other: true },
      cancel: { freeUntil: '2027-01-06' },
      kind: 'stay',
      title: '게로 온센 후가쿠',
      what: '숙소 (게로 1박)',
      from: '2027-01-14',
      to: '2027-01-15',
      fromTime: '15:00',
      toTime: '10:00',
      detail:
        '화실 (프라이빗 욕실) 30㎡ · 1박 2식, 저녁은 방에서 · 금연·트윈 요청함 · 아고다 · 1/5 자동 결제: 39,653엔에 환율 여유 5%를 더한 41,636엔까지 원화로 청구 · 1/6까지 무료 취소 (1/7부터 50%, 1/12부터 환불 불가) · 입탕세는 숙소에서',
      // 아고다 예약 화면(2026-12-14): 총 JPY 39,653, 1/5 환율로 원화 결제. 사용자 "약 32만 원".
      estimate: {
        krw: 326402,
        basis: '아고다 예약할 때 보인 총액 (JPY 39,653, 1/5 환율로 원화 결제)',
        on: '2027-01-05',
      },
      night: 'gero',
      stayId: 'fugaku',
      links: [
        {
          label: '아고다 내 예약 (결제·취소)',
          url: 'https://www.agoda.com/ko-kr/account/bookings.html',
        },
        { label: '숙소 전화 +81-576-25-3428', url: 'tel:+81576253428' },
      ],
    },
    {
      // 아고다 공유 일정 (사용자 2026-12-17). 예약번호·금액은 공유 화면에 없어서 사용자가 앱에서 넣는다.
      id: 'ibis',
      site: '아고다',
      cancel: { none: true },
      kind: 'stay',
      title: '이비스 스타일 나고야',
      what: '숙소 (마지막 1박)',
      from: '2027-01-15',
      to: '2027-01-16',
      fromTime: '14:00',
      toTime: '11:00',
      // 아고다 예약 화면 (2026-12-17 확인): 확정·결제 완료, 환불 불가.
      detail:
        '스탠다드룸 (싱글베드 2개, 금연) · 20㎡ · 성인 2명 · 아고다 · 환불 불가 · 도시세는 체크인 때 숙소에 내요',
      paid: {
        krw: 109880,
        basis: '아고다 결제 완료 (객실 99,888원 + 세금·봉사료 9,992원)',
        on: '2026-12-17',
      },
      night: 'last',
      stayId: 'ibis-styles-nagoya',
      links: [
        {
          label: '아고다 공유 일정',
          url: 'https://www.agoda.com/trips/shared/b51f5359-d4a1-4068-b46f-af5f6e5c757a',
        },
        { label: '호텔 공식', url: 'https://all.accor.com/hotel/B4F6/index.en.shtml' },
        { label: '아고다 내 예약', url: 'https://www.agoda.com/ko-kr/account/bookings.html' },
      ],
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
          booking: 'flight',
          kind: 'flight',
          fixed: true,
        },
        {
          time: '10:00',
          title: '주부공항 → 나고야역 · 메이테츠 μSKY',
          facts: [
            {
              label: '요금',
              text: '1인 1,430엔 = 운임 980엔 + 뮤티켓(지정석) 450엔. 뮤스카이는 전 좌석 지정석이에요',
            },
            { label: '시간', text: '메이테츠 나고야역까지 약 28–30분' },
            {
              label: '타는 법',
              text: '입국장에서 나와 액세스 플라자 쪽 메이테츠 중부국제공항역으로. 발매기·창구에서 승차권과 뮤티켓을 같이 사요',
            },
            {
              label: '더 싸게',
              text: '일반 특급의 지정석이 아닌 칸은 운임 980엔만으로 탈 수 있어요 (시간은 비슷, 자리는 보장 안 돼요)',
            },
          ],
          links: [
            { label: '메이테츠 공식 (한국어)', url: 'https://www.meitetsu.co.jp/kor/' },
            {
              label: '뮤티켓 안내 (공식)',
              url: 'https://www.meitetsu.co.jp/train/ticket_fare/mu/mu_ticket/',
            },
            {
              label: '공항 ↔ 나고야역 가는 법 (나고야 관광)',
              url: 'https://www.nagoya-info.jp/ko/access/centrair/',
            },
          ],
          blog: '메이테츠 뮤스카이 타는법 중부공항',
          mapLabel: '메이테츠 중부국제공항역',
          kind: 'train',
          map: 'Chubu Centrair International Airport',
        },
        {
          time: '12:00',
          title: '아파 호텔에 짐 맡기고 점심',
          booking: 'apa',
          note: '체크인은 15:00부터라 프런트에 짐만 먼저 맡겨요',
          kind: 'food',
        },
        {
          time: '13:30',
          title: '나고야성',
          blog: '나고야성 겨울 후기',
          place: 'nagoya-castle',
          // #472: 나고야시 교통국 요금 검색·1일권 페이지 (2026-12-16). 버스는 어디까지나 1회 210엔.
          facts: [
            {
              label: '교통',
              text: '지하철 표를 그때그때 사요: 나고야→나고야조 240엔 + 나고야조→사카에 210엔 + 사카에→나고야 210엔 = 1인 660엔. 지하철 24시간권 760엔·버스·지하철 1일권 870엔보다 싸요. 도쿠가와엔(B)에 버스로 다녀오면 870엔으로 같아져서 그날은 1일권이 편해요',
            },
          ],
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
          blog: '오아시스21 사카에 후기',
          place: 'oasis21',
          kind: 'sight',
          map: 'Oasis 21 Nagoya',
        },
        {
          time: '17:00',
          title: '미라이 타워에서 해 질 녘 야경',
          blog: '나고야 미라이타워 야경 후기',
          place: 'mirai-tower',
          note: '1월 해 지는 시간은 오후 5시쯤',
          kind: 'sight',
          map: 'Chubu Electric Power MIRAI TOWER',
        },
        {
          time: '18:30',
          title: '저녁 · 세카이노 야마짱 본점 (데바사키)',
          facts: [
            { label: '영업', text: '평일 16:00–23:15' },
            { label: '메뉴', text: '데바사키(닭날개 튀김) · 후추가 맵게 들어가요' },
          ],
          blog: '세카이노 야마짱 본점 후기',
          note: '나고야 명물 매콤한 닭날개 튀김이에요. 미라이 타워에서 걸어서 가요. 평일 16:00–23:15.',
          kind: 'food',
          map: '世界の山ちゃん 本店',
        },
      ],
    },
    {
      date: '2027-01-13',
      area: 'shirakawa',
      // 와그 바우처: 8:50 집합, 9:00 출발. 다카야마 → 시라카와고 순서·시간은 전날 메일로 (상품 페이지에 시간 없음).
      start: '09:00',
      minutes: 600,
      title: '시라카와고 · 다카야마 버스투어',
      plan: [
        {
          time: '08:50',
          title: '버스투어 집합 · 나고야역 다이코도리구치 미니스톱',
          blog: '나고야 시라카와고 다카야마 버스투어 후기',
          note: '9:00 출발이에요. 8:35에 호텔에서 나와요.',
          kind: 'bus',
          fixed: true,
          map: 'ミニストップ 名古屋椿町店',
          mapLabel: '모임 장소 (미니스톱 쓰바키초점)',
          booking: 'shirakawa-tour',
          // On the bus until Takayama (11:30): not free time.
          minutes: 160,
        },
        {
          time: '11:30',
          title: '버스투어 · 히다 다카야마 산마치 옛 거리 + 점심',
          facts: [
            { label: '요금', text: '거리 구경은 무료' },
            { label: '먹을 것', text: '히다규 초밥·꼬치 (투어에 점심 불포함)' },
          ],
          blog: '다카야마 산마치 거리 겨울 후기',
          note: '투어 순서는 다카야마 → 시라카와고예요 (와그 상품 페이지). 시간은 버스 이동 거리로 잡은 대략이라, 정확한 건 전날 메일·가이드 안내를 따라요. 점심은 투어에 안 들어 있어요 (히다규 초밥·꼬치가 명물).',
          kind: 'bus',
          fixed: true,
          booking: 'shirakawa-tour',
          minutes: 120,
          map: 'Sanmachi Suji Takayama',
          mapLabel: '다카야마 산마치 거리',
        },
        {
          time: '14:30',
          title: '버스투어 · 시라카와고 갓쇼즈쿠리 마을',
          facts: [
            {
              label: '전망대',
              text: '시로야마 전망대는 무료 (사유지라 운영 시간에만). 셔틀버스 편도 200엔',
            },
            { label: '신발', text: '눈길이 미끄러워요. 미끄럼 방지 신발이나 아이젠' },
          ],
          links: [
            { label: '시로야마 전망대 (기후 관광)', url: 'https://www.kankou-gifu.jp/spot/1148/' },
          ],
          blog: '시라카와고 겨울 전망대 후기',
          note: '시간은 대략이에요. 정확한 건 전날 메일과 가이드 안내를 따라요.',
          mapLabel: '시라카와고',
          place: 'shirakawago',
          kind: 'bus',
          fixed: true,
          booking: 'shirakawa-tour',
          // The village, then the bus back to Nagoya (~19:00).
          minutes: 270,
          map: 'Shirakawa-go',
        },
        {
          time: '19:00',
          title: '버스투어 끝 · 나고야역 도착',
          note: '도로 사정에 따라 저녁 7시 전후예요. 정확한 시간은 전날 메일과 가이드 안내로.',
          kind: 'bus',
          optionsWhen: '버스가 일찍 나고야역에 도착하면 골라요.',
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
          time: '19:15',
          title: '저녁 · 도리카이 소혼케 에스카점 (오야코동)',
          facts: [
            { label: '영업', text: '11:00–22:00 (L.O. 21:00)' },
            { label: '위치', text: '나고야역 다이코도리구치 쪽 에스카 지하상가' },
          ],
          blog: '도리카이 소혼케 에스카 오야코동 후기',
          note: '나고야 코친 닭 오야코동이에요. 버스 내리는 다이코도리구치 쪽 에스카 지하상가라 바로 가요. 11:00–22:00 (L.O. 21:00).',
          kind: 'food',
          map: '鳥開総本家 エスカ店',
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
          note: '호텔 조식을 먹고 짐을 챙겨요. 9:15쯤 체크아웃해요.',
          kind: 'food',
          area: 'nagoya',
        },
        {
          time: '09:15',
          title: '체크아웃 · 나고야역으로',
          booking: 'apa',
          note: '아파 호텔 나고야에키마에 체크아웃은 10:00까지지만 기차가 9:39라 9:15에 나가요. 역 바로 앞이라 걸어서 금방이에요. 역에서 간식·음료를 사서 타요.',
          kind: 'stay',
          area: 'nagoya',
          map: '名古屋駅',
        },
        {
          time: '09:39',
          title: '특급 히다 5호 나고야 → 게로 (11:29 도착)',
          note: '왼쪽 창가(A)가 히다강·설경 쪽이에요.',
          kind: 'train',
          map: '名古屋駅',
          mapLabel: '나고야역',
          booking: 'hida-5',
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
          facts: [
            { label: '영업', text: '점심 11:00–14:00 (L.O.) · 저녁 17:00–20:00 (L.O.)' },
            { label: '주의', text: '히다규 100% 버거는 점심 한정 하루 20개' },
          ],
          blog: '게로 바덴바덴 히다규 버거 후기',
          note: '역에서 걸어서 3분, 스이메이칸 호텔 안이라 따뜻해요. 히다규 100% 버거는 점심 한정 하루 20개라 짐 맡기고 바로 가요 (점심 11:00–14:00 L.O., 수요일 휴무라 목요일은 열어요). 다 팔렸으면 히다규 함박이나, 온천가에서 히다규 꼬치(오가와야 카나레)를 먹어요.',
          kind: 'food',
          map: '水明館 バーデンバーデン',
          minutes: 60,
        },
        {
          time: '13:00',
          title: '오후 · 갓쇼무라 / 족욕 / 온천 중 하나',
          facts: [
            {
              label: '갓쇼무라',
              text: '8:30–17:00 (입장 16:30까지) · 어른 800엔 · 안에 무료 족욕',
            },
            {
              label: '시라사기노유',
              text: '10:00–20:45 (접수 20:00) · 어른 470엔 · 수요일 휴무 (목요일은 열어요)',
            },
            { label: '족욕', text: '온천가 곳곳 무료 족욕 · 수건만 챙겨요' },
          ],
          links: [
            {
              label: '갓쇼무라 (기후 관광)',
              url: 'https://www.kankou-gifu.jp/spot/detail_1200.html',
            },
            { label: '게로 온천 관광협회', url: 'https://www.gero-spa.com/' },
          ],
          blog: '게로온천 갓쇼무라 후기',
          kind: 'sight',
          minutes: 120,
          note: '맑으면 갓쇼무라, 천천히 쉬고 싶으면 족욕, 추우면 시라사기노유.',
          mapLabel: '게로 온천가',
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
                '온천가 한가운데 공영 대욕장이에요. 10:00–20:45 (접수 20:00까지), 어른 470엔. 수요일 휴무라 목요일은 열어요. 따뜻하게 몸을 녹인 뒤 송영 버스(14:20부터)로 숙소에 가요.',
              access: '게로역에서 걸어서 약 10분',
              map: '下呂温泉 白鷺の湯',
              tags: ['indoor'],
            },
          ],
        },
        {
          time: '15:00',
          title: '후가쿠 체크인',
          booking: 'fugaku',
          blog: '게로온천 후가쿠 후기',
          note: '숙소 메일 기준: 체크인 15:00–19:00, 체크아웃 다음 날 10:00. 역 → 숙소 무료 셔틀 14:20–18:30 (걸어서 10분). 숙박세 1인 ¥350은 현장에서 내요.',
          kind: 'stay',
          map: '下呂温泉 冨岳',
          minutes: 30,
        },
        {
          time: '16:00',
          title: '해 질 녘 온천 · 숙소 대욕장',
          map: '下呂温泉 冨岳',
          note: '전망 대욕장·노천탕에서 히다강이 내려다보여요. 저녁 먹기 전 해 질 무렵에 한 번, 유카타로 갈아입고 쉬어요.',
          kind: 'sight',
          minutes: 60,
        },
        {
          time: '17:30',
          title: '료칸 저녁 · 후가쿠',
          minutes: 90,
          note: '숙소 메일 기준: 저녁은 17:30–19:00 사이에 시작해야 해요. 시작 시간은 체크인할 때 정해요.',
          kind: 'food',
        },
        {
          time: '19:30',
          title: '밤 산책 · 강변 족욕 (분천지)',
          blog: '게로 분천지 족욕',
          note: '히다강 강변의 분천지(噴泉池)는 이제 족욕만 돼요, 무료. 숙소에서 가까워요. 유카타 위에 숙소 겉옷(단젠)을 꼭 입어요. 추우면 숙소 온천으로 바로. 겨울 불꽃놀이(花火物語)는 토요일에만 해서 이날(목요일)은 없어요.',
          kind: 'sight',
          map: '噴泉池 下呂',
          minutes: 40,
        },
        {
          time: '20:30',
          title: '자기 전 온천 · 숙소 대욕장',
          map: '下呂温泉 冨岳',
          note: '자기 전에 한 번 더 몸을 데워요. 다음 날 아침에도 들어가요.',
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
          title: '아침 온천 · 숙소 대욕장',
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
          title: '체크아웃 · 숙소 셔틀로 게로역',
          booking: 'fugaku',
          note: '체크아웃 10:00까지. 9:45 셔틀을 메일로 부탁했어요 (답 오면 확정). 걸으면 10분이에요.',
          kind: 'stay',
          area: 'gero',
          map: 'Gero Station',
          minutes: 30,
        },
        {
          time: '10:27',
          title: '특급 히다 6호 게로 → 나고야 (12:04 도착)',
          note: '오른쪽 창가(D)가 강 쪽이에요.',
          mapLabel: '게로역',
          map: 'Gero Station',
          booking: 'hida-6',
          kind: 'train',
        },
        {
          time: '12:10',
          title: '이비스 스타일 나고야에 짐 맡기기',
          booking: 'ibis',
          note: '체크인은 14:00부터라 큰 짐만 맡기고 바로 점심 먹으러 가요. 방에는 저녁 먹고 돌아와서 들어가요.',
          kind: 'stay',
          area: 'nagoya',
          map: 'ibis Styles Nagoya',
          mapLabel: '이비스 스타일 나고야',
          minutes: 20,
        },
        {
          time: '12:40',
          title: '점심 · 호라이켄 마쓰자카야점 (히쓰마부시)',
          blog: '아쓰타 호라이켄 마쓰자카야점 후기',
          place: 'houraiken-matsuzakaya',
          facts: [
            {
              label: '교통',
              text: '나고야→야바초 240엔, 저녁 뒤 야바초→나고야 240엔 = 1인 480엔이라 패스 없이 표를 사요 (오스·야바톤은 걸어서). 아쓰타 신궁(B)을 더하면 지하철을 두 번 더 타서(한 번에 210엔 이상) 900엔이 넘으니, 그날은 지하철 24시간권 760엔을 사요',
            },
          ],
          note: '나고야역에서 지하철로 사카에까지 약 10분. 평일 점심 11:00–14:30 (L.O.), 줄이 길 수 있어요. 오스 상점가까지 한 정거장이에요.',
          kind: 'food',
          map: 'あつた蓬莱軒 松坂屋店',
        },
        {
          time: '13:30',
          title: '오스 상점가',
          blog: '나고야 오스 상점가 후기',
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
          time: '15:30',
          title: '쉬어 가기 · 오구라 토스트 (콘파루 오스 본점)',
          blog: '콘파루 오스 본점 오구라 토스트',
          place: 'compal-osu',
          note: '버터 토스트에 팥을 올린 나고야 명물. 오스 상점가 안이라 구경하다 들러요.',
          kind: 'food',
          map: 'コンパル 大須本店',
        },
        {
          time: '18:30',
          title: '저녁 · 야바톤 야바초 본점 (미소카쓰)',
          facts: [
            { label: '영업', text: '11:00–21:00' },
            { label: '메뉴', text: '미소카쓰 (된장 소스 돈가스)' },
          ],
          blog: '야바톤 야바초 본점 후기',
          note: '된장 소스 돈가스예요. 오스 상점가에서 걸어서 갈 수 있어요. 11:00–21:00.',
          kind: 'food',
          map: '矢場とん 矢場町本店',
        },
      ],
    },
    {
      date: '2027-01-16',
      minutes: 0,
      title: '집으로',
      plan: [
        {
          time: '07:20',
          title: '체크아웃 · 메이테츠 나고야역까지 걸어서',
          booking: 'ibis',
          note: '호텔에서 나고야역까지 걸어서 약 8분(공식), 짐이 있으면 10~15분 잡아요. 유니몰 지하상가 4번 출구로 들어가면 비를 피할 수 있어요.',
          kind: 'stay',
          area: 'nagoya',
          map: 'Meitetsu Nagoya Station',
          mapLabel: '메이테츠 나고야역',
          minutes: 25,
        },
        {
          time: '07:50',
          title: '나고야역 → 주부공항 · 메이테츠 μSKY',
          facts: [
            {
              label: '요금',
              text: '1인 1,430엔 = 운임 980엔 + 뮤티켓(지정석) 450엔. 뮤스카이는 전 좌석 지정석이에요',
            },
            { label: '시간', text: '중부국제공항역까지 약 28–30분' },
            {
              label: '타는 법',
              text: '메이테츠 나고야역(JR역 옆 메이테츠 백화점 쪽)에서 승차권과 뮤티켓을 같이 사요. 행선지는 중부국제공항',
            },
            {
              label: '더 싸게',
              text: '일반 특급의 지정석이 아닌 칸은 운임 980엔만으로 탈 수 있어요 (시간은 비슷, 자리는 보장 안 돼요)',
            },
          ],
          links: [
            { label: '메이테츠 공식 (한국어)', url: 'https://www.meitetsu.co.jp/kor/' },
            {
              label: '뮤티켓 안내 (공식)',
              url: 'https://www.meitetsu.co.jp/train/ticket_fare/mu/mu_ticket/',
            },
            {
              label: '공항 ↔ 나고야역 가는 법 (나고야 관광)',
              url: 'https://www.nagoya-info.jp/ko/access/centrair/',
            },
          ],
          blog: '메이테츠 뮤스카이 타는법 중부공항',
          mapLabel: '메이테츠 나고야역',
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
          booking: 'flight',
          kind: 'flight',
          fixed: true,
          map: 'Chubu Centrair International Airport',
        },
      ],
    },
  ],
};
