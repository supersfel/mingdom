/** What a customer says on the way out: a thank-you most of the time, now and then something that fits. */
export const FAREWELLS = {
  plain: [
    '감사합니다!',
    '잘 먹을게요~',
    '맛있겠다!',
    '또 올게요!',
    '수고하세요!',
    '따끈따끈하네요',
    '오늘도 대박 나세요!',
    '냄새가 너무 좋아요',
    '고마워요, 사장님!',
    '집에 가서 먹어야지',
    '안녕히 계세요~',
    '잘 받았어요!',
  ],
  perfect: [
    '와, 노릇노릇 딱 좋네요!',
    '갓 구운 거네요, 최고예요',
    '색이 너무 예뻐요',
    '이건 맛없을 수가 없겠다',
  ],
  bulk: [
    '다 같이 나눠 먹을게요!',
    '우와, 정말 많다! 고마워요',
    '회사 사람들이 좋아하겠어요',
    '많이 샀더니 든든하네요',
  ],
  edge: ['이 바삭한 맛에 먹는 거죠!', '딱 제 취향이에요, 감사합니다', '역시 사장님은 알아주시네요'],
  angry: [
    '이게 뭐예요, 에이…',
    '다시는 안 올 거예요!',
    '돈 주고 이걸 어떻게 먹어요',
    '사장님, 너무하시네요',
  ],
  weather: {
    rain: ['비 오는 날엔 붕어빵이죠', '비 맞으며 먹어도 맛있겠어요'],
    cold: ['추운 날엔 역시 붕어빵!', '손이 따뜻해지네요'],
    festival: ['축제 날엔 붕어빵이죠!', '사람 많네요, 대박 나세요!'],
  },
  /** By customer face (the same four who become regulars). */
  regular: [
    ['오늘도 왔어요, 사장님!', '역시 여기가 제일 맛있어요'],
    ['허허, 역시 사장님 솜씨야', '오늘도 잘 먹겠네'],
    ['아이고 고맙네, 손주 갖다줘야지', '늘 고마워요, 사장님'],
    ['엄마한테 자랑해야지!', '사장님 최고!'],
  ],
} as const;

export interface FarewellInput {
  /** Which of the four faces they are. */
  face: number;
  /** Regular level (0 = a stranger). */
  regular: number;
  perfect: boolean;
  bulk: boolean;
  /** They asked about the edge and got what they wanted. */
  edgeMatched: boolean;
  weather: 'sunny' | 'rain' | 'cold' | 'festival';
  /** They were handed something they did not want. */
  angry?: boolean;
}

const pick = <T>(list: readonly T[], roll: number): T =>
  list[Math.min(list.length - 1, Math.floor(roll * list.length))]!;

/** Chance that a line fits the moment rather than a plain thank-you, when one does. */
const SPECIAL = 0.6;

export function farewell(c: FarewellInput, random: () => number): string {
  if (c.angry) return pick(FAREWELLS.angry, random());
  const special: (readonly string[])[] = [];
  if (c.bulk) special.push(FAREWELLS.bulk);
  if (c.edgeMatched) special.push(FAREWELLS.edge);
  const own = FAREWELLS.regular[c.face];
  if (c.regular > 0 && own) special.push(own);
  if (c.perfect) special.push(FAREWELLS.perfect);
  if (c.weather !== 'sunny') special.push(FAREWELLS.weather[c.weather]);
  const roll = random();
  if (special.length > 0 && roll < SPECIAL) {
    const group = pick(special, roll / SPECIAL);
    return pick(group, random());
  }
  return pick(FAREWELLS.plain, random());
}
