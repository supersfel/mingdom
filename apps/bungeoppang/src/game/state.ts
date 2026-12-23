import { judge } from './bake.ts';
import { POUR_FULL_MS, SPILL_FROM, levelAfter, slotLevel, slotZone, topLevel } from './pour.ts';
import {
  BATTER_COST,
  canAfford,
  interestOn,
  FILLING_COST,
  fits,
  isFlawed,
  payFor,
  START_MONEY,
  SPILL_COST,
} from './economy.ts';
import { FILLINGS } from './labels.ts';
import { weatherOf } from './weather.ts';
import { addVisit, regularLevel, visitsOf } from './regulars.ts';
import type { BakeSummary, Bread, Filling, GameState, Order, Slot, UpgradeId } from './types.ts';

/** Longest line the stall ever has (the biggest sign); saves with more are broken. */
export const MAX_CUSTOMERS = 7;

/** How many orders can wait at once: four to start, one more for every two sign levels. */
export const maxCustomers = (g: Pick<GameState, 'levels'>) =>
  Math.min(MAX_CUSTOMERS, 4 + Math.floor(g.levels.sign / 2));
/** Time between customers at each sign level: big steps first, smaller ones later. */
const SIGN_EVERY_MS = [15_000, 12_000, 9_000, 6_000, 5_000, 4_200, 3_600];
const MIN_CUSTOMER_EVERY_MS = 2_500;
/** Share of customers asking for a filling that is still locked (while any is). */
/** Share of customers who come for a big order (단체 주문), one at a time. */
export const BULK_CHANCE = 1 / 15;
const BULK_MIN = 5;
const BULK_SPREAD = 4;
const BULK_PATIENCE_MS = 150_000;
/** Breads waiting to be sold; older ones are thrown away so saves stay small. */
export const TRAY_MAX = 60;
const SLOT_COUNTS = [4, 6, 8];
const MOLD_BONUS_MS = 2_000;
/** When the perfect window opens, by fire level (센 불). */
const FIRE_UNIT_MS = [6_000, 4_000, 2_000];

export interface Upgrade {
  name: string;
  description: string;
  maxLevel: number;
  /** Price of the next level, given the current level. */
  cost: (level: number) => number;
}

export const UPGRADES: Record<UpgradeId, Upgrade> = {
  slots: {
    name: '더 큰 틀',
    description: '한 번에 굽는 붕어빵 칸이 늘어나요 (4\u00a0→\u00a06\u00a0→\u00a08칸)',
    maxLevel: 2,
    cost: (level) => [1_500, 4_000][level] ?? Infinity,
  },
  custard: {
    name: '슈크림',
    description: '달콤한 슈크림 붕어빵을 팔 수 있어요',
    maxLevel: 1,
    cost: () => 2_000,
  },
  fire: {
    name: '센 불',
    description: '더 빨리 구워져요 (6\u00a0→\u00a04\u00a0→\u00a02초). 대신 딱 좋음 구간도 짧아져요',
    maxLevel: 2,
    cost: (level) => [4_000, 10_000][level] ?? Infinity,
  },
  sweetPotato: {
    name: '고구마 소',
    description: '포근한 고구마 붕어빵을 팔 수 있어요',
    maxLevel: 1,
    cost: () => 3_000,
  },
  choco: {
    name: '초코 소',
    description: '진한 초코 붕어빵을 팔 수 있어요',
    maxLevel: 1,
    cost: () => 5_000,
  },
  pizza: {
    name: '피자 소',
    description: '고소한 피자 붕어빵을 팔 수 있어요',
    maxLevel: 1,
    cost: () => 8_000,
  },
  pumpkin: {
    name: '단호박 소',
    description: '달콤한 단호박 붕어빵을 팔 수 있어요',
    maxLevel: 1,
    cost: () => 15_000,
  },
  greenTea: {
    name: '녹차 소',
    description: '향긋한 녹차 붕어빵을 팔 수 있어요',
    maxLevel: 1,
    cost: () => 18_000,
  },
  cheese: {
    name: '치즈 소',
    description: '쭉 늘어나는 치즈 붕어빵을 팔 수 있어요',
    maxLevel: 1,
    cost: () => 12_000,
  },
  recipe: {
    name: '비법 소스',
    description: '붕어빵 값이 단계마다 15%씩 올라요 (후반용)',
    maxLevel: 5,
    // 6,000 · 9,000 · 13,000 · 18,000 · 24,000원
    cost: (level) => [6_000, 9_000, 13_000, 18_000, 24_000][level] ?? Infinity,
  },
  goodMold: {
    name: '좋은 무쇠 틀',
    description: '딱 좋게 구워지는 시간이 2초 늘어나요',
    maxLevel: 3,
    cost: (level) => 3_000 * (level + 1),
  },
  sign: {
    name: '예쁜 간판',
    description: '손님이 더 자주 찾아오고, 2단계마다 한 명 더 줄 서요',
    maxLevel: SIGN_EVERY_MS.length - 1,
    // 2,500 · 5,000 · 7,500, then 12,000 · 16,000 · 20,000원
    cost: (level) => (level < 3 ? 2_500 * (level + 1) : 4_000 * level),
  },
};

const UNLOCKS: Partial<Record<UpgradeId, Filling>> = {
  custard: 'custard',
  sweetPotato: 'sweetPotato',
  choco: 'choco',
  pizza: 'pizza',
  cheese: 'cheese',
  pumpkin: 'pumpkin',
  greenTea: 'greenTea',
};

const emptySlots = (n: number): Slot[] => Array.from({ length: n }, () => ({ stage: 'empty' }));

export function newGame(): GameState {
  return {
    version: 1,
    money: START_MONEY,
    unlocked: ['redBean', 'custard'],
    levels: {
      slots: 0,
      fire: 0,
      custard: 1,
      sweetPotato: 0,
      choco: 0,
      pizza: 0,
      cheese: 0,
      pumpkin: 0,
      greenTea: 0,
      recipe: 0,
      goodMold: 0,
      sign: 0,
    },
    mold: { slots: emptySlots(SLOT_COUNTS[0] ?? 4), closedAt: null, fresh: [] },
    tray: [],
    customers: [],
    lastBake: null,
    stats: {
      baked: 0,
      perfect: 0,
      sold: 0,
      missed: 0,
      earnedToday: 0,
      bestDay: 0,
      day: '',
      reputation: 0,
      streak: 0,
      goal: dailyGoal(0),
      goalHit: false,
      angry: 0,
    },
    nextId: 1,
  };
}

/** Brings an older save up to today's rules: custard is open from the start, and the mold has its full cavities. */
export function upgradeSave(g: GameState): GameState {
  const withCustard = g.unlocked.includes('custard')
    ? g
    : { ...g, unlocked: [...g.unlocked, 'custard' as const], levels: { ...g.levels, custard: 1 } };
  return fitSlots(withCustard);
}

/** Grows a mold saved with fewer cavities (older versions) to what its level allows. */
export function fitSlots(g: GameState): GameState {
  const want = SLOT_COUNTS[g.levels.slots] ?? g.mold.slots.length;
  if (g.mold.slots.length >= want) return g;
  return {
    ...g,
    mold: { ...g.mold, slots: [...g.mold.slots, ...emptySlots(want - g.mold.slots.length)] },
  };
}

/** Extra perfect-band time from the mold upgrade. */
export const perfectBonusMs = (g: GameState) => g.levels.goodMold * MOLD_BONUS_MS;

/** Time until a bread is perfectly baked with the current fire. */
export const bakeUnitMs = (g: GameState) =>
  FIRE_UNIT_MS[g.levels.fire] ?? FIRE_UNIT_MS.at(-1) ?? 2_000;

/** Reputation points: a crispy-edged bread sold, a customer who gave up waiting. */
export const REP_PER_EDGE = 3;
export const REP_PER_MISS = 2;
/** A customer handed a mistake. */
export const REP_PER_ANGRY = 3;
/** A big order handed over in full gets talked about. */
export const REP_PER_BULK = 5;
/** Every just-right bread sold, and reaching today's goal. */
export const REP_PER_PERFECT = 1;
export const GOAL_REP = 5;
/** Extra money for each bake in a row that came out all just right (from the second, up to ×4). */
export const STREAK_BONUS = 100;
const STREAK_STEPS = 4;

/** Today's goal: at least 2,000원, else close to the best day (rounded up to 500원). */
export function dailyGoal(bestDay: number): number {
  return Math.max(2_000, Math.ceil((bestDay * 0.9) / 500) * 500);
}

/** What the neighbourhood calls the shop. */
export function repRank(reputation: number): string {
  if (reputation >= 80) return '줄 서는 맛집';
  if (reputation >= 50) return '소문난 가게';
  if (reputation >= 20) return '동네 단골집';
  return '새로 연 가게';
}
export const REP_MAX = 100;
const rep = (g: GameState) => Math.min(REP_MAX, Math.max(0, g.stats.reputation ?? 0)) / REP_MAX;
const withRep = (g: GameState, change: number) =>
  Math.min(REP_MAX, Math.max(0, (g.stats.reputation ?? 0) + change));

/** How often a new customer shows up: the sign and a good name bring them sooner. */
export const customerEveryMs = (g: GameState) =>
  Math.max(
    MIN_CUSTOMER_EVERY_MS,
    Math.round(
      (SIGN_EVERY_MS[g.levels.sign] ?? SIGN_EVERY_MS.at(-1) ?? 15_000) *
        (1 - 0.3 * rep(g)) *
        weatherOf(g.stats.day).arrival,
    ),
  );

/** An empty line never keeps the player waiting long, not even on a new game (#686). */
const EMPTY_LINE_EVERY_MS = 3_000;

/** Gap before the next customer: the usual pace, but at most 3 s while nobody is waiting. */
export const nextCustomerInMs = (g: GameState) =>
  g.customers.length === 0 ? Math.min(EMPTY_LINE_EVERY_MS, customerEveryMs(g)) : customerEveryMs(g);

/** Share of customers who ask for the edge, or for none: 5%, up to 15% at a famous shop (kept rare so the game stays easy). */
export const edgeChance = (g: GameState) => 0.05 + 0.1 * rep(g);

/** Customers of a well-known shop wait longer (×1 to ×1.25). */
export const patienceBonus = (g: GameState) => 1 + 0.25 * rep(g);

function updateSlot(g: GameState, i: number, from: Slot['stage'], next: (s: Slot) => Slot | null) {
  const slot = g.mold.slots[i];
  if (g.mold.closedAt !== null || !slot || slot.stage !== from) return g;
  const replaced = next(slot);
  if (!replaced) return g;
  const slots = g.mold.slots.slice();
  slots[i] = replaced;
  const fresh = g.mold.fresh.slice();
  if (fresh[i] != null) fresh[i] = null;
  return { ...g, mold: { ...g.mold, slots, fresh } };
}

/** The just-baked bread still sitting in cavity i (null once taken out or sold). */
export function freshIn(g: GameState, i: number): Bread | null {
  const id = g.mold.fresh[i];
  if (id == null || id === 'ash') return null;
  return g.tray.find((b) => b.id === id) ?? null;
}

/** A bread in cavity i burnt to black ash and is waiting to be swept out. */
export const ashIn = (g: GameState, i: number) => g.mold.fresh[i] === 'ash';

/** Lifts the baked bread out of cavity i onto the rack (ash is simply swept away). */
export function takeOut(g: GameState, i: number): GameState {
  if (g.mold.fresh[i] == null) return g;
  const fresh = g.mold.fresh.slice();
  fresh[i] = null;
  return { ...g, mold: { ...g.mold, fresh } };
}

/** Pays for ingredients; unchanged when the step did not happen or there is not enough money. */
function charge(before: GameState, after: GameState, cost: number): GameState {
  if (after === before || !canAfford(before, cost)) return before;
  return { ...after, money: after.money - cost };
}

/**
 * Holds the kettle over cavity i for `ms`: the first drop into an empty cavity pays for the
 * batter, then the level rises; over the filling it pours the top layer.
 */
export function pourInto(g: GameState, i: number, ms: number): GameState {
  const poured = pourLayer(g, i, ms);
  if (poured === g) return g;
  const peak = (x: GameState) => {
    const s = x.mold.slots[i];
    return Math.max(slotLevel(s), topLevel(s));
  };
  if (peak(g) > SPILL_FROM || peak(poured) <= SPILL_FROM) return poured;
  // Batter runs over the edge: that extra batter costs a little; without the money it stops at the brim.
  if (canAfford(poured, SPILL_COST)) return { ...poured, money: poured.money - SPILL_COST };
  const slots = poured.mold.slots.slice();
  const s = slots[i];
  if (s && s.stage !== 'empty') {
    slots[i] =
      s.stage === 'topped' && topLevel(s) > SPILL_FROM
        ? { ...s, top: SPILL_FROM }
        : { ...s, level: Math.min(slotLevel(s), SPILL_FROM) };
  }
  return { ...poured, mold: { ...poured.mold, slots } };
}

function pourLayer(g: GameState, i: number, ms: number): GameState {
  const slot = g.mold.slots[i];
  if (!slot || !(ms > 0) || freshIn(g, i) || ashIn(g, i)) return g;
  switch (slot.stage) {
    case 'empty':
      return charge(
        g,
        updateSlot(g, i, 'empty', () => ({ stage: 'batter', level: levelAfter(0, ms) })),
        BATTER_COST,
      );
    case 'batter':
      return updateSlot(g, i, 'batter', (s) => ({
        stage: 'batter',
        level: levelAfter(slotLevel(s), ms),
      }));
    case 'filled':
      return updateSlot(g, i, 'filled', (s) =>
        s.stage === 'filled'
          ? { stage: 'topped', filling: s.filling, level: slotLevel(s), top: levelAfter(0, ms) }
          : null,
      );
    case 'topped':
      return updateSlot(g, i, 'topped', (s) =>
        s.stage === 'topped' ? { ...s, top: levelAfter(topLevel(s), ms) } : null,
      );
  }
}

/** A just-right bottom layer in one go (an empty cavity only). */
export const pour = (g: GameState, i: number) =>
  g.mold.slots[i]?.stage === 'empty' ? pourInto(g, i, POUR_FULL_MS) : g;

export const addFilling = (g: GameState, i: number, filling: Filling) =>
  charge(
    g,
    updateSlot(g, i, 'batter', (s) =>
      g.unlocked.includes(filling) ? { stage: 'filled', filling, level: slotLevel(s) } : null,
    ),
    FILLING_COST[filling],
  );

/** Lent when the till is empty and there is nothing left to bake or sell. */
export const RESCUE_MONEY = 1_000;

/** Out of money with nothing in the mold and nothing sellable: the game would be stuck. */
export function needsRescue(g: GameState): boolean {
  return (
    !canAfford(g, BATTER_COST + FILLING_COST.redBean) &&
    g.mold.closedAt === null &&
    g.mold.slots.every((s) => s.stage === 'empty') &&
    !g.tray.some((b) => !isFlawed(b))
  );
}

/** A neighbour lends enough to start again, only when stuck. */
export const rescue = (g: GameState): GameState =>
  needsRescue(g) ? { ...g, money: g.money + RESCUE_MONEY } : g;

/**
 * Customers do not wait while the mold is shut: push their arrival forward by `ms`, never past
 * `now` (time already paused when the save was read must not count twice).
 */
export function pauseCustomers(g: GameState, ms: number, now = Infinity): GameState {
  if (g.customers.length === 0 || !(ms > 0)) return g;
  return {
    ...g,
    customers: g.customers.map((c) => ({ ...c, arrivedAt: Math.min(now, c.arrivedAt + ms) })),
  };
}

/** A just-right top layer in one go (over the filling only). */
export const top = (g: GameState, i: number) =>
  g.mold.slots[i]?.stage === 'filled' ? pourInto(g, i, POUR_FULL_MS) : g;

export function closeLid(g: GameState, now: number): GameState {
  if (g.mold.closedAt !== null || g.mold.slots.every((s) => s.stage === 'empty')) return g;
  // In debt: this bake's interest is paid as the lid closes.
  const interest = interestOn(g.money);
  return {
    ...g,
    money: g.money - interest,
    mold: { ...g.mold, closedAt: now, fresh: [], interest },
    lastBake: null,
  };
}

export function openLid(g: GameState, now: number): GameState {
  const { closedAt } = g.mold;
  if (closedAt === null) return g;
  const summary: BakeSummary = { perfect: 0, raw: 0, overdone: 0, burnt: 0, wasted: 0 };
  const tray = g.tray.slice();
  let nextId = g.nextId;
  const fresh: GameState['mold']['fresh'] = [];
  for (const slot of g.mold.slots) {
    fresh.push(null);
    if (slot.stage === 'empty') continue;
    // Every bake comes out, mistakes included: the baker throws those away by hand (#156).
    const hollow = slot.stage === 'batter';
    const open = slot.stage === 'filled';
    const doneness = judge(now - closedAt, perfectBonusMs(g), bakeUnitMs(g));
    if (hollow) summary.wasted++;
    else if (open && doneness !== 'burnt') summary.open = (summary.open ?? 0) + 1;
    else summary[doneness]++;
    fresh[fresh.length - 1] = nextId;
    const zone = slotZone(slot);
    tray.push({
      id: nextId++,
      filling: hollow ? 'redBean' : slot.filling,
      doneness,
      ...(open ? { open: true } : {}),
      ...(hollow ? { hollow: true } : {}),
      ...(zone === 'wings' ? { wings: true } : zone === 'thin' ? { thin: true } : {}),
    });
  }
  const baked =
    summary.perfect + summary.raw + summary.overdone + summary.burnt + (summary.open ?? 0);
  const allPerfect = summary.perfect > 0 && summary.perfect === baked && summary.wasted === 0;
  // (open-top breads count in baked, so they break the streak too)
  const streak = allPerfect ? (g.stats.streak ?? 0) + 1 : 0;
  const bonus = streak >= 2 ? STREAK_BONUS * Math.min(streak - 1, STREAK_STEPS) : 0;
  if (bonus) summary.bonus = bonus;
  return {
    ...g,
    money: g.money + bonus,
    mold: {
      slots: emptySlots(g.mold.slots.length),
      closedAt: null,
      fresh,
      interest: g.mold.interest,
    },
    tray: tray.length > TRAY_MAX ? tray.slice(-TRAY_MAX) : tray,
    nextId,
    lastBake: summary,
    stats: {
      ...g.stats,
      baked: g.stats.baked + baked,
      perfect: g.stats.perfect + summary.perfect,
      streak,
    },
  };
}

/** Adds a customer if the queue has room. `random` returns [0, 1). */
export function spawnCustomer(g: GameState, now: number, random: () => number): GameState {
  if (g.customers.length >= maxCustomers(g)) return g;
  const filling = g.unlocked[Math.floor(random() * g.unlocked.length)] ?? 'redBean';
  const count = 1 + Math.min(2, Math.floor(random() * 3));
  const face = Math.floor(random() * 4);
  const picky = random() >= 1 - edgeChance(g);
  const edge: Order['edge'] = picky ? (random() < 0.5 ? 'with' : 'without') : undefined;
  const bulk = !edge && !g.customers.some((c) => c.bulk) && random() >= 1 - BULK_CHANCE;
  const many = bulk
    ? BULK_MIN + Math.min(BULK_SPREAD - 1, Math.floor(random() * BULK_SPREAD))
    : count;
  const patienceMs = Math.round(
    (bulk ? BULK_PATIENCE_MS : 50_000 + count * 10_000) * patienceBonus(g),
  );
  const order: Order = {
    id: g.nextId,
    filling,
    count: many,
    arrivedAt: now,
    patienceMs,
    face,
    ...(edge ? { edge } : {}),
    ...(bulk ? { bulk } : {}),
  };
  return { ...g, customers: [...g.customers, order], nextId: g.nextId + 1 };
}

export function dropImpatient(g: GameState, now: number): GameState {
  const staying = g.customers.filter((c) => now - c.arrivedAt <= c.patienceMs);
  if (staying.length === g.customers.length) return g;
  const missed = g.customers.length - staying.length;
  return {
    ...g,
    customers: staying,
    stats: {
      ...g.stats,
      missed: g.stats.missed + missed,
      reputation: withRep(g, -missed * REP_PER_MISS),
    },
  };
}

export function serve(g: GameState, orderId: number, breadIds: number[]): GameState {
  const order = g.customers.find((c) => c.id === orderId);
  const ids = new Set(breadIds);
  const breads = g.tray.filter((b) => ids.has(b.id));
  if (!order || breads.length !== ids.size) return g;
  const { ok, pay, tip, angry } = payFor(
    order,
    breads,
    g.levels.recipe,
    regularLevel(visitsOf(g.stats, order.face)),
    weatherOf(g.stats.day).price,
  );
  if (angry) {
    // Handed a mistake: no money, the bread is gone, the customer leaves and talks.
    return {
      ...g,
      tray: g.tray.filter((b) => !ids.has(b.id)),
      customers: g.customers.filter((c) => c.id !== orderId),
      stats: {
        ...g.stats,
        angry: (g.stats.angry ?? 0) + 1,
        reputation: withRep(g, -REP_PER_ANGRY),
      },
    };
  }
  if (!ok) return g;
  const earned = pay + tip;
  const earnedToday = g.stats.earnedToday + earned;
  const goalHit = g.stats.goalHit || earnedToday >= g.stats.goal;
  const repGain =
    breads.filter((b) => b.wings).length * REP_PER_EDGE +
    breads.filter((b) => b.doneness === 'perfect').length * REP_PER_PERFECT +
    (goalHit && !g.stats.goalHit ? GOAL_REP : 0) +
    (order.bulk ? REP_PER_BULK : 0);
  return {
    ...g,
    money: g.money + earned,
    tray: g.tray.filter((b) => !ids.has(b.id)),
    customers: g.customers.filter((c) => c.id !== orderId),
    stats: {
      ...g.stats,
      sold: g.stats.sold + breads.length,
      regulars: addVisit(g.stats, order.face),
      reputation: withRep(g, repGain),
      earnedToday,
      goalHit,
      bestDay: Math.max(g.stats.bestDay, earnedToday),
    },
  };
}

export function buy(g: GameState, id: UpgradeId): GameState {
  const upgrade = UPGRADES[id];
  const level = g.levels[id];
  const price = upgrade.cost(level);
  if (level >= upgrade.maxLevel || g.money < price) return g;
  const levels = { ...g.levels, [id]: level + 1 };
  const filling = UNLOCKS[id];
  let mold = g.mold;
  if (id === 'slots') {
    const count = SLOT_COUNTS[level + 1] ?? g.mold.slots.length;
    mold = { ...g.mold, slots: [...g.mold.slots, ...emptySlots(count - g.mold.slots.length)] };
  }
  return {
    ...g,
    money: g.money - price,
    levels,
    mold,
    unlocked: filling && !g.unlocked.includes(filling) ? [...g.unlocked, filling] : g.unlocked,
  };
}

/** Share of breads baked just right, in whole percent; null before the first bake. */
export const perfectRate = (s: GameState['stats']): number | null =>
  s.baked === 0 ? null : Math.round((s.perfect / s.baked) * 100);

/** Starts a new day's earnings when the local date changes. */
export function rollDay(g: GameState, day: string): GameState {
  if (g.stats.day === day) return g;
  return {
    ...g,
    stats: { ...g.stats, day, earnedToday: 0, goal: dailyGoal(g.stats.bestDay), goalHit: false },
  };
}

export const PICK_ORDER: Record<string, number> = { perfect: 0, raw: 1, overdone: 2 };

/** Best breads for an order: right filling, perfect first, never burnt. Null if not enough. */
export function pickFor(order: Order, tray: GameState['tray']): number[] | null {
  const usable = tray
    .filter((b) => fits(order, b))
    .sort((a, b) => (PICK_ORDER[a.doneness] ?? 9) - (PICK_ORDER[b.doneness] ?? 9));
  return usable.length < order.count ? null : usable.slice(0, order.count).map((b) => b.id);
}

export function discard(g: GameState, breadIds: number[]): GameState {
  const ids = new Set(breadIds);
  const tray = g.tray.filter((b) => !ids.has(b.id));
  return tray.length === g.tray.length ? g : { ...g, tray };
}
