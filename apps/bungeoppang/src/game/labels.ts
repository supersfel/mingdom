import { bands, PERFECT_FROM_MS } from './bake.ts';
import { levelZone, slotLevel } from './pour.ts';
import type { Doneness, Filling, Slot } from './types.ts';

export const FILLING_NAME: Record<Filling, string> = {
  redBean: '팥',
  custard: '슈크림',
  sweetPotato: '고구마',
  choco: '초코',
  pizza: '피자',
  cheese: '치즈',
  pumpkin: '단호박',
  greenTea: '녹차',
};
/** Every filling, in the order they open (cheapest first). */
export const FILLINGS: readonly Filling[] = [
  'redBean',
  'custard',
  'sweetPotato',
  'choco',
  'pizza',
  'cheese',
  'pumpkin',
  'greenTea',
];
export const DONENESS_NAME: Record<Doneness, string> = {
  raw: '덜 익음',
  perfect: '딱 좋음',
  overdone: '조금 탐',
  burnt: '새까맣게 탄',
};

export function slotLabel(slot: Slot): string {
  switch (slot.stage) {
    case 'empty':
      return '비어 있음';
    case 'batter': {
      const zone = levelZone(slotLevel(slot));
      return zone === 'thin' ? '반죽 (조금)' : zone === 'wings' ? '반죽 (넘침)' : '반죽';
    }
    case 'filled':
      return `${FILLING_NAME[slot.filling]} 소`;
    case 'topped':
      return `덮음 (${FILLING_NAME[slot.filling]})`;
  }
}

/** What the baker sees while the lid is closed, by elapsed time. */
export function bakingHint(elapsedMs: number, bonusMs = 0, unitMs = PERFECT_FROM_MS): string {
  const b = bands(bonusMs, unitMs);
  if (elapsedMs < b.from) return '아직 하얘요';
  if (elapsedMs < b.to) return '노릇노릇! 지금 열면 딱 좋아요';
  if (elapsedMs < b.burnt) return '고소한 냄새… 조금 탔을지도';
  return '탄 냄새가 나요! 얼른 열어요';
}

/** A bread by its looks, for screen readers: "위가 빈 테두리 바삭 딱 좋음 팥 붕어빵". */
export const breadName = (b: {
  filling: Filling;
  doneness: Doneness;
  open?: boolean;
  wings?: boolean;
  thin?: boolean;
  hollow?: boolean;
}) =>
  `${b.open ? '위가 빈 ' : ''}${b.wings ? '테두리 바삭 ' : b.thin ? '얇은 ' : ''}${DONENESS_NAME[b.doneness]} ${b.hollow ? '소 없는' : FILLING_NAME[b.filling]} 붕어빵`;
