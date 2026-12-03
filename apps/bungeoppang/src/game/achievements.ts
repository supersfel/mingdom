import { UPGRADES } from './state.ts';
import { FILLINGS } from './labels.ts';
import type { GameState, UpgradeId } from './types.ts';

export interface AchievementDef {
  id: string;
  name: string;
  hint: string;
  goal: number;
  value: (g: GameState) => number;
}
export interface Achievement extends AchievementDef {
  progress: number;
  done: boolean;
}

const maxed = (id: UpgradeId) => (g: GameState) => g.levels[id];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'sold1', name: '첫 손님', hint: '붕어빵 1개 팔기', goal: 1, value: (g) => g.stats.sold },
  {
    id: 'sold100',
    name: '단골이 생겼어요',
    hint: '붕어빵 100개 팔기',
    goal: 100,
    value: (g) => g.stats.sold,
  },
  {
    id: 'sold500',
    name: '줄 서는 가게',
    hint: '붕어빵 500개 팔기',
    goal: 500,
    value: (g) => g.stats.sold,
  },
  {
    id: 'sold2000',
    name: '붕어빵 장인',
    hint: '붕어빵 2,000개 팔기',
    goal: 2000,
    value: (g) => g.stats.sold,
  },
  {
    id: 'perfect50',
    name: '손맛 좋은 사장님',
    hint: '딱 좋게 50개 굽기',
    goal: 50,
    value: (g) => g.stats.perfect,
  },
  {
    id: 'perfect500',
    name: '황금 손',
    hint: '딱 좋게 500개 굽기',
    goal: 500,
    value: (g) => g.stats.perfect,
  },
  {
    id: 'day5000',
    name: '대박 하루',
    hint: '하루에 5,000원 벌기',
    goal: 5_000,
    value: (g) => g.stats.bestDay,
  },
  {
    id: 'day30000',
    name: '축제 같은 하루',
    hint: '하루에 3만원 벌기',
    goal: 30_000,
    value: (g) => g.stats.bestDay,
  },
  {
    id: 'fame',
    name: '동네 명소',
    hint: '가게 평판 100점 채우기',
    goal: 100,
    value: (g) => g.stats.reputation,
  },
  {
    id: 'allFillings',
    name: '맛의 달인',
    hint: '모든 소 열기',
    goal: FILLINGS.length,
    value: (g) => g.unlocked.length,
  },
  {
    id: 'bigMold',
    name: '큰 틀 사장님',
    hint: '더 큰 틀 끝까지',
    goal: UPGRADES.slots.maxLevel,
    value: maxed('slots'),
  },
  {
    id: 'fire',
    name: '불의 사나이',
    hint: '센 불 끝까지',
    goal: UPGRADES.fire.maxLevel,
    value: maxed('fire'),
  },
  {
    id: 'sign',
    name: '번쩍번쩍 간판',
    hint: '예쁜 간판 끝까지',
    goal: UPGRADES.sign.maxLevel,
    value: maxed('sign'),
  },
  {
    id: 'sauce',
    name: '비법 전수자',
    hint: '비법 소스 끝까지',
    goal: UPGRADES.recipe.maxLevel,
    value: maxed('recipe'),
  },
];

export const achievementsOf = (g: GameState): Achievement[] =>
  ACHIEVEMENTS.map((a) => {
    const progress = Math.min(a.goal, Math.max(0, a.value(g)));
    return { ...a, progress, done: progress >= a.goal };
  });

export const doneCount = (g: GameState) => achievementsOf(g).filter((a) => a.done).length;
