export type Filling =
  'redBean' | 'custard' | 'sweetPotato' | 'choco' | 'pizza' | 'cheese' | 'pumpkin' | 'greenTea';
export type Doneness = 'raw' | 'perfect' | 'overdone' | 'burnt';

export interface Bread {
  id: number;
  filling: Filling;
  doneness: Doneness;
  /** Batter ran over the edge and baked into a crispy square edge in the shape of the mold (테두리). */
  wings?: boolean;
  /** Too little batter: a thin, flat bread. */
  thin?: boolean;
  /** Never covered with batter on top: the filling shows. A mistake, not for sale. */
  open?: boolean;
  /** Batter baked with no filling inside. `filling` is only a placeholder. A mistake, not for sale. */
  hollow?: boolean;
}

/** `level`: how full the bottom layer is (1 = to the brim); `top`: the layer over the filling. */
export type Slot =
  | { stage: 'empty' }
  | { stage: 'batter'; level?: number }
  | { stage: 'filled'; filling: Filling; level?: number }
  | { stage: 'topped'; filling: Filling; level?: number; top?: number };

export interface Mold {
  slots: Slot[];
  /** When the lid (the fold) was closed; null while open. */
  closedAt: number | null;
  /** Bread id baked in each cavity, shown there until taken out; 'ash' for one that burnt to cinders. */
  fresh: (number | 'ash' | null)[];
  /** Interest paid on the debt when this bake started. */
  interest?: number | undefined;
}

export interface Order {
  id: number;
  filling: Filling;
  count: number;
  arrivedAt: number;
  patienceMs: number;
  /** Which customer face to draw. */
  face: number;
  /** Some customers care about the crispy edge: only with it, or only without. */
  edge?: 'with' | 'without';
  /** A special customer buying for a crowd (단체 주문): many breads, a long wait, a bonus. */
  bulk?: boolean;
}

export type UpgradeId =
  | 'slots'
  | 'recipe'
  | 'fire'
  | 'custard'
  | 'sweetPotato'
  | 'choco'
  | 'pizza'
  | 'cheese'
  | 'pumpkin'
  | 'greenTea'
  | 'goodMold'
  | 'sign';

export interface BakeSummary {
  perfect: number;
  raw: number;
  overdone: number;
  burnt: number;
  wasted: number;
  /** Baked without the top layer (open-top mistakes). */
  open?: number;
  /** Paid on the spot for a streak of all-perfect bakes. */
  bonus?: number;
}

export interface Stats {
  baked: number;
  perfect: number;
  sold: number;
  missed: number;
  earnedToday: number;
  /** How well known the shop is (0–100): good breads, crispy edges and goals raise it; lost customers lower it. */
  reputation: number;
  bestDay: number;
  /** Local date (YYYY-MM-DD) that earnedToday belongs to. */
  day: string;
  /** Bakes in a row where every bread came out just right. */
  streak: number;
  /** Today's earnings goal (set at the start of each day) and whether it was reached. */
  goal: number;
  goalHit: boolean;
  /** Customers who were handed a mistake and stormed off. */
  angry?: number;
  /** Times each customer face (one regular per face) was served. */
  regulars?: number[];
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
