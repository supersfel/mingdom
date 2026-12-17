import type { YoutubePick } from './places.ts';

/**
 * The video the user sent (2026-12-17): 가오니의 메뉴판GAONI, 2-day Nagoya food vlog, uploaded
 * 2026-12-08. Shop names were read off the signs and Google Maps cards shown in the video; what
 * the YouTuber said is summarized in my words from the auto captions (#564).
 */
const VIDEO = {
  channel: '가오니의 메뉴판GAONI',
  video: '나고야 가지마세요.. 저만 가게 (맛집개많음)',
  videoId: 'qWfwRNz65yI',
  checked: '2026-12-17',
} as const;

const pick = (at: number, said: string[], missed?: string): YoutubePick => ({
  ...VIDEO,
  at,
  said,
  ...(missed ? { missed } : {}),
});

export const PLACE_YOUTUBE: Record<string, YoutubePick> = {
  yabaton: pick(88, [
    '비행기가 1시간 반 늦어 숙소 가기 전에 바로 들러, 소스 반반으로 시켰어요.',
    '"신기한 맛, 맛있다"며 순식간에 다 먹었어요.',
    '다음 날 도모요시 돈가스를 먹고는 그쪽이 훨씬 낫다고 했어요.',
  ]),
  ibasho: pick(
    75,
    ['비행기 지연으로 시간이 안 맞아 하나오카로 바꿨어요.'],
    '첫날 가려던 장어집인데 저녁 8시에 닫아 못 갔어요.',
  ),
  hanaoka: pick(320, [
    '웨이팅 앱에 11팀 대기를 걸고 뛰어갔는데, 회전이 빨라 금방 들어갔어요.',
    '밤 9시 반쯤 그날 웨이팅 접수가 끝나, 거의 마지막 손님이었대요.',
    '손님이 대부분 한국인이라 여행 온 느낌은 덜했다고 해요.',
  ]),
  moumoutei: pick(1016, [
    '예약하고 가서 기다리지 않고 바로 앉았어요.',
    '와규 덮밥이 아주 부드럽고 소스가 맛있다며 감탄을 연발했어요.',
    '너무 맛있어서 15분 만에 다 먹었다고 해요.',
  ]),
  'ebisoba-hiiro': pick(1183, [
    '검색하다 찾은 곳인데, 손님이 다 일본인이었대요.',
    '새우 맛이 진한 라멘. 진하고 자극적인 맛 좋아하면 강력 추천이래요.',
    '직원들이 친절했대요. 시내에서 지하철로 약 40분 걸려요.',
  ]),
  tomoyoshi: pick(1376, [
    '히이로 라멘집 바로 옆 이자카야의 점심 돈가스 정식이에요.',
    '양이 엄청 많은데 우리 돈 1만 2천 원쯤이라며 놀랐어요.',
    '돈가스가 입에서 녹는다며 야바톤보다 훨씬 낫다, "인생 돈가스"급이래요.',
    '라멘집과 이곳 둘 다 강력 추천이라고 했어요.',
  ]),
  'fille-de-vincennes': pick(1542, [
    '시내에서 추천받아 간 오래된 다방이에요.',
    '시럽에 적신 프렌치토스트가 겉은 바삭하다고 했어요.',
    '실내에서 담배를 피울 수 있어 냄새가 좀 난대요. 케이크도 하나 포장했어요.',
  ]),
  'harbs-sakae': pick(1687, [
    '본점이라 케이크를 다시 사 먹어 봤어요.',
    '예전에 먹은 크레이프 케이크도 그저 그랬고, 소문만큼인지는 모르겠대요.',
  ]),
  'mitsukoshi-dango': pick(1832, [
    '미쓰코시 지하 1층 가게인데, 유튜버도 가게 이름은 모른대요.',
    '당고 3개를 사서 밤 야식으로 먹었어요. 쫀득쫀득하고 달다고 했어요.',
  ]),
  'osu-sushi': pick(1859, [
    '리뷰엔 예약 없이는 어렵다고 했는데, 17:30 문 열 때 가서 바로 들어갔어요.',
    '초밥 세트를 먹고 30분 만에 나왔어요.',
  ]),
  shibafukuya: pick(1983, [
    '둘째 날 저녁에 간 두 번째 장어집. 영상 설명란에 지도 링크가 있어요.',
    '전날 장어보다 더 맛있다며 "오늘 되는 날"이라고 했어요.',
    '한국어 메뉴판은 없고 태블릿으로 주문해요. 히쓰마부시 5,800엔.',
  ]),
  sakateba: pick(2228, [
    '첫날 못 간 테바사키 이자카야에 둘째 날 다시 가서, 예약 없이 들어갔어요.',
    '테바사키가 육즙이 많고 너무 맛있다며 기분이 좋아졌대요.',
  ]),
};
