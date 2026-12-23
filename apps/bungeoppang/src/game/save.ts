import { DEBT_LIMIT } from './economy.ts';
import { FILLINGS as FILLING_LIST } from './labels.ts';
import { LEVEL_MAX } from './pour.ts';
import {
  dailyGoal,
  MAX_CUSTOMERS,
  newGame,
  pauseCustomers,
  UPGRADES,
  upgradeSave,
} from './state.ts';
import type { GameState, UpgradeId } from './types.ts';

export const SAVE_KEY = 'bungeoppang:v1';
/** A save this version could not read, kept so no progress is lost. */
export const BROKEN_KEY = 'bungeoppang:v1:unread';
const MAX_SAVE_BYTES = 200_000;

/** Stamped with the time so a reopened app can pause customers for the time it was shut (#560). */
export const save = (g: GameState, now = Date.now()) => JSON.stringify({ ...g, savedAt: now });

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

const FILLINGS = new Set<string>(FILLING_LIST);
const DONENESS = new Set(['raw', 'perfect', 'overdone', 'burnt']);
const STAGES = new Set(['empty', 'batter', 'filled', 'topped']);

const isFilling = (v: unknown) => typeof v === 'string' && FILLINGS.has(v);
const isLevel = (v: unknown) => v === undefined || (isNum(v) && v >= 0 && v <= LEVEL_MAX);
const isFlag = (v: unknown) => v === undefined || typeof v === 'boolean';
const isSlot = (v: unknown) =>
  isObj(v) &&
  typeof v.stage === 'string' &&
  STAGES.has(v.stage) &&
  (v.stage === 'empty' || v.stage === 'batter' || isFilling(v.filling)) &&
  isLevel(v.level) &&
  isLevel(v.top);
const isBread = (v: unknown) =>
  isObj(v) &&
  isNum(v.id) &&
  isFilling(v.filling) &&
  typeof v.doneness === 'string' &&
  DONENESS.has(v.doneness) &&
  isFlag(v.wings) &&
  isFlag(v.thin) &&
  isFlag(v.open) &&
  isFlag(v.hollow);
const isOrder = (v: unknown) =>
  isObj(v) &&
  isNum(v.id) &&
  isFilling(v.filling) &&
  isNum(v.count) &&
  isNum(v.arrivedAt) &&
  isNum(v.patienceMs) &&
  isNum(v.face) &&
  (v.edge === undefined || v.edge === 'with' || v.edge === 'without') &&
  (v.bulk === undefined || typeof v.bulk === 'boolean');
const listOf = (v: unknown, check: (x: unknown) => boolean, max: number) =>
  Array.isArray(v) && v.length <= max && v.every(check);

/** A level past an upgrade's top (or below 0, or fractional) from a broken or older save (#562). */
function clampLevels(levels: GameState['levels']): GameState['levels'] {
  const out = { ...levels };
  for (const id of Object.keys(UPGRADES) as UpgradeId[]) {
    out[id] = Math.min(UPGRADES[id].maxLevel, Math.max(0, Math.floor(out[id])));
  }
  return out;
}

/**
 * Reads a saved game; null when it is missing, broken or from another version.
 * The shop pauses while the app is shut, as it does while out of sight: waiting customers lose no
 * patience for that time (#560).
 */
export function read(text: string | null, now = Date.now()): GameState | null {
  if (!text || text.length > MAX_SAVE_BYTES) return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isObj(data) || data.version !== 1) return null;
  const fresh = newGame();
  const ok =
    isNum(data.money) &&
    // Debt is allowed (DEBT_LIMIT, plus interest a little past it); anything wilder is a broken save.
    data.money >= -10 * DEBT_LIMIT &&
    isNum(data.nextId) &&
    listOf(data.unlocked, isFilling, FILLINGS.size) &&
    isObj(data.levels) &&
    // Levels added in later versions may be missing from older saves; they start at 0.
    Object.keys(fresh.levels).every((k) => {
      const v = (data.levels as Record<string, unknown>)[k];
      return v === undefined || isNum(v);
    }) &&
    isObj(data.mold) &&
    listOf(data.mold.slots, isSlot, 8) &&
    (data.mold.closedAt === null || isNum(data.mold.closedAt)) &&
    (data.mold.fresh === undefined ||
      listOf(data.mold.fresh, (x) => x === null || x === 'ash' || isNum(x), 8)) &&
    listOf(data.tray, isBread, 500) &&
    listOf(data.customers, isOrder, MAX_CUSTOMERS) &&
    isObj(data.stats);
  if (!ok || !isObj(data.stats) || !isObj(data.mold) || !isObj(data.levels)) return null;
  // Old saves may hold an order for a filling that is not open (the removed "wish" customers).
  const open = Array.isArray(data.unlocked) ? (data.unlocked as unknown[]) : [];
  const customers = (data.customers as { filling: string }[]).filter((c) =>
    open.includes(c.filling),
  );
  const { savedAt, ...saved } = data;
  const away = isNum(savedAt) ? now - savedAt : 0;
  const game = upgradeSave({
    ...fresh,
    ...saved,
    customers,
    levels: clampLevels({ ...fresh.levels, ...data.levels } as GameState['levels']),
    mold: {
      ...fresh.mold,
      ...data.mold,
      interest:
        isNum(data.mold.interest) && data.mold.interest >= 0 ? data.mold.interest : undefined,
    },
    stats: {
      ...fresh.stats,
      ...data.stats,
      reputation:
        isNum(data.stats.reputation) && data.stats.reputation >= 0 && data.stats.reputation <= 100
          ? data.stats.reputation
          : 0,
      streak:
        isNum(data.stats.streak) && data.stats.streak >= 0 ? Math.floor(data.stats.streak) : 0,
      goal:
        isNum(data.stats.goal) && data.stats.goal > 0
          ? data.stats.goal
          : dailyGoal(isNum(data.stats.bestDay) ? data.stats.bestDay : 0),
      goalHit: data.stats.goalHit === true,
      regulars: listOf(data.stats.regulars, (x) => isNum(x) && x >= 0, 4)
        ? (data.stats.regulars as number[])
        : undefined,
      angry: isNum(data.stats.angry) && data.stats.angry >= 0 ? Math.floor(data.stats.angry) : 0,
    },
  } as GameState);
  return pauseCustomers(game, away);
}

/** The saved game, or a new one when it cannot be read. */
export const load = (text: string | null, now = Date.now()): GameState =>
  read(text, now) ?? newGame();
