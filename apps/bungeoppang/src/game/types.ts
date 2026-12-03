export type Filling = 'redBean' | 'custard' | 'sweetPotato' | 'choco' | 'pizza' | 'cheese';
export type Doneness = 'raw' | 'perfect' | 'overdone' | 'burnt';

export interface Bread {
  id: number;
  filling: Filling;
  doneness: Doneness;
}

export type Slot =
  | { stage: 'empty' }
  | { stage: 'batter' }
  | { stage: 'filled'; filling: Filling }
  | { stage: 'topped'; filling: Filling };

export interface Mold {
  slots: Slot[];
  /** When the lid (the fold) was closed; null while open. */
  closedAt: number | null;
  /** Bread id baked in each cavity, shown there until taken out; 'ash' for one that burnt to cinders. */
  fresh: (number | 'ash' | null)[];
}

export interface Order {
  id: number;
  filling: Filling;
  count: number;
  arrivedAt: number;
  patienceMs: number;
  /** Which customer face to draw. */
  face: number;
}

export type UpgradeId =
  'slots' | 'fire' | 'custard' | 'sweetPotato' | 'choco' | 'pizza' | 'cheese' | 'goodMold' | 'sign';

export interface BakeSummary {
  perfect: number;
  raw: number;
  overdone: number;
  burnt: number;
  wasted: number;
}

export interface Stats {
  baked: number;
  perfect: number;
  sold: number;
  missed: number;
  earnedToday: number;
  bestDay: number;
  /** Local date (YYYY-MM-DD) that earnedToday belongs to. */
  day: string;
}

export interface GameState {
  version: 1;
  money: number;
  unlocked: Filling[];
  levels: Record<UpgradeId, number>;
  mold: Mold;
  tray: Bread[];
  customers: Order[];
  lastBake: BakeSummary | null;
  stats: Stats;
  nextId: number;
}
