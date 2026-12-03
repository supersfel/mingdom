import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Ash } from './art/Ash.tsx';
import { Bun } from './art/Bun.tsx';
import { BakeTimer } from './BakeTimer.tsx';
import { Cavity } from './art/Cavity.tsx';
import { Bag } from './Bag.tsx';
import { weatherOf } from './game/weather.ts';
import { regularLevel, visitsOf } from './game/regulars.ts';
import { achievementsOf } from './game/achievements.ts';
import { CustomerLine, EDGE_WISH } from './Customers.tsx';
import { bagAdd, bagFill, bagKeep, bagReady, bagRemove } from './game/bag.ts';
import { LidButton } from './LidButton.tsx';
import { FullscreenButton } from './FullscreenButton.tsx';
import { GoalBar, MoneyBadge } from './Money.tsx';
import {
  BATTER_COST,
  canAfford,
  FILLING_COST,
  fits,
  isFlawed,
  payFor,
  PREF_TIP,
  BULK_TIP,
} from './game/economy.ts';
import { useTrashDrag } from './useTrashDrag.ts';
import { rackSummary, stackRack } from './game/rack.ts';
import {
  DONENESS_NAME,
  FILLING_NAME,
  FILLINGS,
  bakingHint,
  breadName,
  slotLabel,
} from './game/labels.ts';
import { pourCue, slotLevel, topLevel } from './game/pour.ts';
import type { Cue } from './game/cues.ts';
import type { HumKind } from './feedback.ts';
import {
  ashIn,
  discard,
  freshIn,
  bakeUnitMs,
  perfectBonusMs,
  pickFor,
  pourInto,
  serve,
  takeOut,
  REP_PER_EDGE,
  GOAL_REP,
  REP_PER_ANGRY,
  REP_PER_BULK,
} from './game/state.ts';
import { PourGauge, Spoon, Kettle } from './Tools.tsx';
import { usePourDrag } from './usePourDrag.ts';
import type { BakeSummary, Bread, Filling, GameState, Order, Slot } from './game/types.ts';

const FILLING_COLOR: Record<Filling, string> = {
  redBean: '#7e3324',
  custard: '#f2c14e',
  sweetPotato: '#e8a33c',
  choco: '#4a2a1a',
  pizza: '#e8705a',
  cheese: '#f8dc72',
  pumpkin: '#f0a020',
  greenTea: '#8fbf6a',
};

/** The fillings already open, plus the next one to buy as a locked teaser. */
export function visibleBowls(unlocked: readonly Filling[]): Filling[] {
  const next = FILLINGS.find((f) => !unlocked.includes(f));
  return FILLINGS.filter((f) => unlocked.includes(f) || f === next);
}

/** How long the bag takes to fold shut before it goes to the customer. */
const SEAL_MS = 520;

/** A clock that only ticks while something on screen depends on it. */
function useNow(everyMs: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (everyMs === null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

function bakeMessage(b: BakeSummary, streak: number): string {
  const extras = [
    b.raw && `덜 익음 ${b.raw}개`,
    b.overdone && `조금 탐 ${b.overdone}개`,
    b.burnt && `새까맣게 탐 ${b.burnt}개`,
    b.open && `위 반죽 없음 ${b.open}개`,
    b.wasted && `소 없음 ${b.wasted}개`,
  ].filter(Boolean);
  const mistakes = b.raw + b.overdone + b.burnt + b.wasted + (b.open ?? 0);
  if (mistakes > 0) extras.push('실수 빵은 쓰레기통으로');
  const head = b.perfect ? `딱 좋게 ${b.perfect}개 구웠어요!` : '이번엔 아쉬워요';
  const combo = b.bonus ? [`연속 ${streak}번 딱 좋음! +${b.bonus.toLocaleString('ko-KR')}원`] : [];
  return [head, ...combo, ...extras].join(' · ');
}

/** The batter in a cavity: it rises with the bottom layer, and the top layer can spill over into a crispy edge. */
function slotLook(slot: Slot) {
  if (slot.stage === 'empty') return null;
  if (slot.stage === 'batter') return <Bun look="batter" fill={slotLevel(slot)} />;
  const fill = Math.max(slotLevel(slot), topLevel(slot));
  return <Bun look={slot.stage} filling={slot.filling} fill={fill} />;
}

/** The plate's cavities in a grid that is mirrored on the lid, so they meet when folded. */
function Cavities({ count, children }: { count: number; children?: ReactNode }) {
  const cols = count <= 3 ? 1 : 2;
  return (
    <div
      className="cavities"
      style={{
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
        gridTemplateRows: `repeat(${Math.ceil(count / cols)}, 1fr)`,
      }}
    >
      {children ??
        Array.from({ length: count }, (_, i) => (
          <span key={i} className="cell">
            <Cavity />
          </span>
        ))}
    </div>
  );
}

function Steam() {
  return (
    <div className="steam" aria-hidden>
      <span />
      <span />
      <span />
    </div>
  );
}

/** The outside of the lid: what you see while it is closed (and on the folded cover screen). */
function LidBack({ count }: { count: number }) {
  return (
    <div className="plate plate--back" aria-hidden>
      <Cavities count={count}>
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className="cell cell--emboss">
            <Cavity />
          </span>
        ))}
      </Cavities>
    </div>
  );
}

export function Shop({
  game,
  update,
  wide,
  folded = false,
  canDetect,
  onCue,
  onHum,
  onLid,
  onMenu,
}: {
  game: GameState;
  update: (change: (g: GameState) => GameState) => void;
  wide: boolean;
  /** Fold mode and the phone is shut (cover screen), even with nothing to bake. */
  folded?: boolean;
  /** Fold mode: folding the phone is the lid, so there are no lid buttons. */
  canDetect: boolean;
  /** Sound and buzz for moments that are not game-state changes (pouring). */
  onCue?: (cue: Cue) => void;
  /** Background sound while pouring. */
  onHum?: (kind: HumKind, strength: number) => void;
  onLid: (closed: boolean) => void;
  onMenu: (sheet: 'store' | 'records') => void;
}) {
  const closed = game.mold.closedAt !== null;
  // Baking hints need a quick clock; patience bars only need one tick a second.
  const now = useNow(closed ? 500 : game.customers.length > 0 ? 1000 : null);
  const [selected, setSelected] = useState<number[]>([]);
  // The open bag: whose order, and which breads are in it so far (#158).
  const [bag, setBag] = useState<{ orderId: number; ids: number[] } | null>(null);
  const [sealing, setSealing] = useState(false);
  const [shake, setShake] = useState(0);
  // Set while a bag is being handed over: the customer then leaves because they were served.
  const handedOver = useRef(false);
  const [notice, setNotice] = useState<{ text: string; kind: 'sale' | 'warn' } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 2400);
    return () => clearTimeout(id);
  }, [notice]);

  // A new achievement is announced a moment after the sale notice, so it is not hidden by it.
  const doneIds = achievementsOf(game)
    .filter((a) => a.done)
    .map((a) => a.id)
    .join(',');
  const seenDone = useRef(doneIds);
  useEffect(() => {
    const before = new Set(seenDone.current.split(',').filter(Boolean));
    seenDone.current = doneIds;
    const fresh = achievementsOf(gameRef.current).filter((a) => a.done && !before.has(a.id));
    const first = fresh[0];
    if (!first) return;
    const id = setTimeout(
      () => setNotice({ text: `업적 달성! ${first.name}`, kind: 'sale' }),
      1400,
    );
    return () => clearTimeout(id);
  }, [doneIds]);

  const weather = weatherOf(game.stats.day);
  const slots = game.mold.slots;
  const fresh = slots.map((_, i) => freshIn(game, i));
  const freshIds = new Set(fresh.flatMap((b) => (b ? [b.id] : [])));
  const rack = game.tray.filter((b) => !freshIds.has(b.id));
  const rackRef = useRef(rack);
  rackRef.current = rack;

  const gameRef = useRef(game);
  gameRef.current = game;
  const warn = useCallback((text: string) => setNotice({ text, kind: 'warn' }), []);
  const { drag, pour, start } = usePourDrag({ game, update, warn });

  // A tick as the batter reaches just right, a double tick as it spills.
  const pourLevel = pour
    ? (() => {
        const s = pourInto(game, pour.slot, pour.ms).mold.slots[pour.slot];
        return s?.stage === 'topped' ? topLevel(s) : slotLevel(s);
      })()
    : null;
  const pouringSlot = pour?.slot ?? null;
  useEffect(() => {
    if (pouringSlot === null) return;
    onHum?.('pour', 1);
    // Batter hitting the hot, empty iron hisses.
    if (gameRef.current.mold.slots[pouringSlot]?.stage === 'empty') onCue?.('sear');
    return () => onHum?.('pour', 0);
  }, [pouringSlot, onHum, onCue]);
  const lastLevel = useRef<{ slot: number; level: number } | null>(null);
  useEffect(() => {
    if (!pour || pourLevel === null) {
      lastLevel.current = null;
      return;
    }
    const last = lastLevel.current;
    if (last && last.slot === pour.slot) {
      const cue = pourCue(last.level, pourLevel);
      if (cue) onCue?.(cue);
    }
    lastLevel.current = { slot: pour.slot, level: pourLevel };
  }, [pour, pourLevel, onCue]);

  // Dragging a pile into the trash throws away the whole pile.
  const trash = useTrashDrag(
    (id) => {
      const pile = stackRack(rackRef.current).find((s) => s.breads.some((b) => b.id === id));
      const ids = pile ? pile.breads.map((b) => b.id) : [id];
      update((g) => discard(g, ids));
      setSelected((sel) => sel.filter((x) => !ids.includes(x)));
    },
    (id) => dropInBag(id),
  );
  // A pile dragged onto the open bag puts one bread in.
  const dropInBag = (id: number) => {
    const pile = stackRack(rackRef.current).find((st) => st.breads.some((b) => b.id === id));
    if (pile) putInBag(pile.breads.map((b) => b.id));
  };
  // A tap picks one more of the pile; past the last one it puts them all back.
  const togglePile = (ids: number[]) => {
    if (bag) return putInBag(ids);
    setSelected((sel) => {
      const next = ids.find((id) => !sel.includes(id));
      return next === undefined ? sel.filter((x) => !ids.includes(x)) : [...sel, next];
    });
  };

  const handOver = (order: Order, ids: number[]) => {
    const name = FILLING_NAME[order.filling];
    const idSet = new Set(ids);
    const given = game.tray.filter((b) => idSet.has(b.id));
    const { ok, pay, tip, angry } = payFor(
      order,
      given,
      game.levels.recipe,
      regularLevel(visitsOf(game.stats, order.face)),
      weatherOf(game.stats.day).price,
    );
    if (angry) {
      update((g) => serve(g, order.id, ids));
      setSelected([]);
      setNotice({
        text: `손님이 화났어요! "이걸 팔아요?" · 돈은 못 받고 평판 -${REP_PER_ANGRY}`,
        kind: 'warn',
      });
      return;
    }
    const wings = given.filter((b) => b.wings).length;
    if (!ok) {
      setNotice({ text: `주문과 달라요 · ${name} ${order.count}개를 골라 주세요`, kind: 'warn' });
      return;
    }
    update((g) => serve(g, order.id, ids));
    setSelected([]);
    const prefTip = order.edge ? PREF_TIP * order.count : 0;
    const bulkTip = order.bulk ? BULK_TIP * order.count : 0;
    // Worked out here, with the sale, so the cheer is part of the same notice.
    const goalNow = !game.stats.goalHit && game.stats.earnedToday + pay + tip >= game.stats.goal;
    const extras = [
      goalNow && `오늘 목표 달성! 평판 +${GOAL_REP}`,
      tip - prefTip - bulkTip && `팁 ${tip - prefTip - bulkTip}원`,
      bulkTip && `단체 보너스 ${bulkTip}원 · 평판 +${REP_PER_BULK}`,
      prefTip && `취향 팁 ${prefTip}원`,
      wings && `바삭 테두리 · 평판 +${wings * REP_PER_EDGE}`,
    ].filter(Boolean);
    setNotice({
      text: `+${(pay + tip).toLocaleString('ko-KR')}원${extras.length ? ` (${extras.join(' · ')})` : ''}`,
      kind: 'sale',
    });
  };

  const bagOrder = bag ? game.customers.find((c) => c.id === bag.orderId) : undefined;
  const orderTitle = (order: Order) => {
    const want = `${FILLING_NAME[order.filling]} ${order.count}개`;
    return order.edge ? `${want} · ${EDGE_WISH[order.edge]}` : want;
  };
  const handOverRef = useRef(handOver);
  handOverRef.current = handOver;

  /** The customer's ticket was tapped: open their bag, with what was already picked on the rack. */
  const openBag = (order: Order) => {
    const fit = game.tray.filter((b) => fits(order, b)).length;
    if (fit === 0 && selected.length === 0) {
      const kind =
        order.edge === 'with' ? '테두리 바삭 ' : order.edge === 'without' ? '테두리 없는 ' : '';
      setNotice({
        text: `${kind}${FILLING_NAME[order.filling]} 붕어빵이 ${order.count}개 더 필요해요`,
        kind: 'warn',
      });
      return;
    }
    let ids: number[] = [];
    for (const id of bagKeep(game.tray, selected)) ids = bagAdd(order, game.tray, ids, id).ids;
    setSelected([]);
    setSealing(false);
    handedOver.current = false;
    setBag({ orderId: order.id, ids });
  };
  const closeBag = () => {
    setBag(null);
    setSealing(false);
  };
  /** One of the breads of a pile goes into the open bag; the wrong one bounces back. */
  const putInBag = (pileIds: number[]) => {
    if (!bag || !bagOrder || sealing) return;
    const id = pileIds.find((x) => !bag.ids.includes(x));
    if (id === undefined) return;
    const r = bagAdd(bagOrder, game.tray, bag.ids, id);
    if (r.reject === 'wrong') {
      setShake((n) => n + 1);
      setNotice({ text: `${orderTitle(bagOrder)}만 담을 수 있어요`, kind: 'warn' });
      return;
    }
    if (r.reject === 'full') {
      setShake((n) => n + 1);
      return;
    }
    onCue?.('plop');
    setBag({ orderId: bag.orderId, ids: r.ids });
  };

  // Gone from the rack meanwhile (thrown away) or the customer left: the bag follows.
  useEffect(() => {
    if (!bag) return;
    if (!bagOrder) {
      setBag(null);
      setSealing(false);
      if (handedOver.current) return;
      setNotice({ text: '손님이 기다리다 가버렸어요', kind: 'warn' });
      return;
    }
    const kept = bagKeep(game.tray, bag.ids);
    if (kept.length !== bag.ids.length) setBag({ orderId: bag.orderId, ids: kept });
  }, [bag, bagOrder, game.tray]);

  // Full and right: the flap folds down, then the bag goes to the customer.
  const ready = !!bag && !!bagOrder && bagReady(bagOrder, game.tray, bag.ids);
  const readyKey = ready && bag ? bag.ids.join(',') : '';
  useEffect(() => {
    if (!readyKey || !bag || !bagOrder) return;
    const order = bagOrder;
    const ids = bag.ids;
    setSealing(true);
    const id = setTimeout(() => {
      handedOver.current = true;
      handOverRef.current(order, ids);
      setBag(null);
      setSealing(false);
    }, SEAL_MS);
    return () => {
      clearTimeout(id);
      setSealing(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyKey]);

  useEffect(() => {
    if (!bag) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeBag();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bag !== null]);

  const hasAny = slots.some((s) => s.stage !== 'empty');
  const allTopped = hasAny && slots.every((s) => s.stage === 'empty' || s.stage === 'topped');
  const ash = slots.map((_, i) => ashIn(game, i));
  const anyAsh = ash.some(Boolean);
  const anyFresh = fresh.some(Boolean) || anyAsh;
  const short = (cost: number) => !canAfford(game, cost);
  // Interest paid when this bake started (in debt), told while baking and with the result.
  const interestNote = game.mold.interest
    ? ` · 빚 이자 ${game.mold.interest.toLocaleString('ko-KR')}원`
    : '';

  let message: string;
  if (closed) {
    message = `굽는 중 · ${bakingHint(now - (game.mold.closedAt ?? now), perfectBonusMs(game), bakeUnitMs(game))}${interestNote}`;
  } else if (game.lastBake && anyFresh) {
    const take = fresh.some(Boolean) ? '눌러서 꺼내요' : '눌러서 재를 치워요';
    message = `${bakeMessage(game.lastBake, game.stats.streak)}${interestNote} · ${take}`;
  } else if (!hasAny && short(BATTER_COST + FILLING_COST.redBean)) {
    message = '빚이 한도에 찼어요 · 진열대 붕어빵을 팔아요';
  } else if (game.lastBake && !hasAny) {
    message = bakeMessage(game.lastBake, game.stats.streak);
  } else if (!hasAny) {
    message = '주전자를 칸으로 끌어와 꾹 눌러 부어요';
  } else if (allTopped) {
    message = canDetect ? '다 덮었어요! 폰을 접어서 구워요' : '다 덮었어요! 뚜껑을 닫아 구워요';
  } else {
    message = '소 그릇에서 소를 끌어 넣고, 주전자로 덮어요';
  }

  const perfectNow = game.lastBake !== null && game.lastBake.perfect > 0 && anyFresh;

  const bottom = (
    <section className="plate plate--bottom" aria-label="붕어빵 틀">
      <CustomerLine
        customers={game.customers}
        now={now}
        onServe={openBag}
        regulars={game.stats.regulars}
        activeId={bag?.orderId}
      />
      <Cavities count={slots.length}>
        {slots.map((stored, i) => {
          // While the kettle pours here, show the batter rising before it is committed.
          const pouring = pour?.slot === i ? pour : null;
          const slot = pouring ? (pourInto(game, i, pouring.ms).mold.slots[i] ?? stored) : stored;
          const baked = fresh[i];
          const cinders = ash[i];
          const what = cinders
            ? '타서 재가 됐어요 · 치우기'
            : baked
              ? `${breadName(baked)} 꺼내기`
              : slotLabel(slot);
          return (
            <button
              key={i}
              type="button"
              className={`cell ${baked || cinders ? 'cell--fresh' : ''} ${drag?.over === i ? 'is-target' : ''}`}
              data-slot={i}
              disabled={closed}
              aria-label={`${i + 1}번 칸: ${what}`}
              onClick={() => {
                if (baked || cinders) update((g) => takeOut(g, i));
                else if (slot.stage === 'empty' || slot.stage === 'filled')
                  warn('주전자를 끌어와서 부어요');
                else if (slot.stage === 'batter') warn('소 그릇에서 소를 끌어 넣어요');
              }}
            >
              <Cavity />
              {cinders ? (
                <span className="cell__bun cell__bun--ash">
                  <Ash />
                </span>
              ) : baked ? (
                <span className="cell__bun cell__bun--baked">
                  <Bun
                    look={baked.doneness}
                    filling={baked.filling}
                    wings={!!baked.wings}
                    thin={!!baked.thin}
                    open={!!baked.open}
                    hollow={!!baked.hollow}
                  />
                </span>
              ) : (
                slotLook(slot) && (
                  <span className={`cell__bun ${pouring ? 'is-pouring' : ''}`}>
                    {slotLook(slot)}
                    {/* Raw batter on hot iron bubbles. */}
                    <span className="bubbles" aria-hidden>
                      <span />
                      <span />
                      <span />
                      <span />
                    </span>
                  </span>
                )
              )}
              {pouring && (
                <PourGauge level={slot.stage === 'topped' ? topLevel(slot) : slotLevel(slot)} />
              )}
            </button>
          );
        })}
      </Cavities>
      <p className={`status ${closed ? 'is-baking' : ''}`} role="status">
        {message}
      </p>
      <div className="bench" aria-label="도구">
        <button
          type="button"
          className={`kettle-home ${drag?.tool === 'kettle' ? 'is-away' : ''}`}
          aria-label={`반죽 주전자 (한 칸 ${BATTER_COST}원) · 칸으로 끌어 부어요`}
          disabled={closed}
          onPointerDown={(e) => start('kettle', e)}
        >
          <Kettle />
          <span className="bench__name" aria-hidden>
            반죽
          </span>
        </button>
        <div className="bowls" role="group" aria-label="소 그릇">
          {visibleBowls(game.unlocked).map((f) => {
            const locked = !game.unlocked.includes(f);
            return (
              <button
                key={f}
                type="button"
                aria-label={
                  locked
                    ? `${FILLING_NAME[f]} (상점에서 열어요)`
                    : `${FILLING_NAME[f]} (${FILLING_COST[f]}원) · 칸으로 끌어 넣어요`
                }
                disabled={locked || closed}
                className={`bowl ${drag?.tool === f ? 'is-active' : ''}`}
                onPointerDown={(e) => start(f, e)}
              >
                <span className="bowl__dish" aria-hidden>
                  <span style={{ background: FILLING_COLOR[f] }} />
                </span>
                <span className="bowl__name" aria-hidden>
                  {FILLING_NAME[f]}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );

  const counter = (
    <div className="counter">
      <div className="purse">
        <MoneyBadge money={game.money} />
        <GoalBar earned={game.stats.earnedToday} goal={game.stats.goal} hit={game.stats.goalHit} />
        <p
          className={`weather weather--${weather.id}`}
          aria-label={`오늘 날씨 ${weather.name}, ${weather.hint}`}
        >
          <span aria-hidden>{`${weather.mark} ${weather.name}`}</span>
        </p>
      </div>
      <div className="menu">
        <button type="button" className="menu__btn" onClick={() => onMenu('store')}>
          상점
        </button>
        <button type="button" className="menu__btn" onClick={() => onMenu('records')}>
          기록
        </button>
        <FullscreenButton />
      </div>
    </div>
  );

  const summary = rackSummary(rack);
  const tray = (
    <section className="rack" aria-label="진열대">
      <div className="rack__head">
        <h2 className="rack__title">
          진열대 <span>{rack.length}</span>
        </h2>
        {rack.length > 0 && (
          <ul className="rack__kinds" aria-label="진열대에 있는 것">
            {summary.kinds.map((k) => (
              <li
                key={k.filling}
                aria-label={`${FILLING_NAME[k.filling]} ${k.count}개${k.edge ? `, 테두리 바삭 ${k.edge}개` : ''}`}
              >
                <span aria-hidden>
                  {FILLING_NAME[k.filling]} <b>{k.count}</b>
                  {k.edge > 0 && <small>테두리 {k.edge}</small>}
                </span>
              </li>
            ))}
            {summary.mistakes > 0 && (
              <li className="rack__kind--flaw" aria-label={`버릴 실수 빵 ${summary.mistakes}개`}>
                <span aria-hidden>
                  실수 <b>{summary.mistakes}</b>
                </span>
              </li>
            )}
          </ul>
        )}
        <button
          type="button"
          data-trash
          className={`trash ${trash.drag?.over ? 'trash--open' : ''}`}
          aria-label={
            selected.length > 0
              ? `고른 ${selected.length}개 쓰레기통에 버리기`
              : '쓰레기통 · 실수 빵을 끌어다 버려요'
          }
          onClick={() => {
            if (selected.length === 0) return;
            update((g) => discard(g, selected));
            setSelected([]);
          }}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
            <path className="trash__lid" d="M4 6h16M9 6V4h6v2" />
            <path d="M6 6l1 14h10l1-14M10 10v7M14 10v7" />
          </svg>
        </button>
      </div>
      {rack.length === 0 ? (
        <p className="rack__empty">아직 구운 붕어빵이 없어요</p>
      ) : (
        <div className="rack__list">
          {stackRack(rack.filter((x) => !bag?.ids.includes(x.id))).map(({ key, breads }) => {
            const b = breads[0]!;
            const ids = breads.map((x) => x.id);
            const n = breads.length;
            const picked = ids.filter((id) => selected.includes(id)).length;
            const name = n > 1 ? `${breadName(b)} ${n}개` : breadName(b);
            const art = (label?: string) => (
              <Bun
                look={b.doneness}
                filling={b.filling}
                wings={!!b.wings}
                thin={!!b.thin}
                open={!!b.open}
                hollow={!!b.hollow}
                label={label}
              />
            );
            return (
              <button
                key={key}
                type="button"
                className={`rack__item ${isFlawed(b) ? 'rack__item--flaw' : ''} ${n > 1 ? 'rack__item--pile' : ''} ${trash.drag?.id !== undefined && ids.includes(trash.drag.id) ? 'is-dragging' : ''}`}
                aria-label={
                  n > 1 ? (picked > 0 ? `${name} · ${picked}개 골랐어요` : name) : undefined
                }
                aria-pressed={picked > 0}
                onPointerDown={(e) => trash.start(b.id, e)}
                onClick={() => {
                  if (!trash.wasDrag()) togglePile(ids);
                }}
              >
                {n > 2 && <span className="rack__under rack__under--2">{art()}</span>}
                {n > 1 && <span className="rack__under rack__under--1">{art()}</span>}
                <span className="rack__top">{art(n > 1 ? undefined : name)}</span>
                <span className="rack__cap" aria-hidden>
                  <b>{b.hollow ? '소 없음' : FILLING_NAME[b.filling]}</b>
                  <small>
                    {DONENESS_NAME[b.doneness]}
                    {b.wings ? ' · 바삭' : ''}
                  </small>
                </span>
                {n > 1 && (
                  <span className="rack__count" aria-hidden>
                    {picked > 0 ? `${picked}/${n}` : `×${n}`}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
      {selected.length > 0 && (
        <div className="rack__actions">
          <span>{selected.length}개 골랐어요 · 쪽지는 건네기, 쓰레기통은 버리기</span>
        </div>
      )}
      {trash.drag && (
        <div
          className="rack__ghost"
          style={{ transform: `translate(${trash.drag.x}px, ${trash.drag.y}px)` }}
          aria-hidden
        >
          {(() => {
            const b = game.tray.find((x) => x.id === trash.drag?.id);
            return b ? (
              <Bun
                look={b.doneness}
                filling={b.filling}
                wings={!!b.wings}
                thin={!!b.thin}
                open={!!b.open}
                hollow={!!b.hollow}
              />
            ) : null;
          })()}
        </div>
      )}
    </section>
  );

  // Fold mode: the phone is the lid (fold to close, unfold to open), so no buttons, only a hint.
  const lid = canDetect ? (
    !closed &&
    !folded && (
      <div className="lid">
        <p className="lid__hint">폰을 접으면 뚜껑이 닫혀요</p>
      </div>
    )
  ) : (
    <LidButton closed={closed} canDetect={false} disabled={!closed && !hasAny} onToggle={onLid} />
  );

  return (
    <div
      className={`stall ${wide ? 'stall--wide' : 'stall--narrow'} ${closed ? 'is-closed' : ''} ${bag ? 'has-bag' : ''}`}
    >
      <h1 className="sr-only">붕어빵 가게</h1>
      {wide ? (
        <>
          {bottom}
          <div className="hinge" aria-hidden>
            <span />
            <span />
            <span />
          </div>
          <div className="lid-wrap">
            <div className="lid-flip">
              <div className="plate plate--top">
                <div className="mirror" aria-hidden>
                  <Cavities count={slots.length} />
                </div>
                {counter}
                {tray}
              </div>
              <LidBack count={slots.length} />
            </div>
          </div>
        </>
      ) : closed || folded ? (
        <LidBack count={slots.length} />
      ) : (
        <>
          {bottom}
          {counter}
          {tray}
        </>
      )}
      {closed && <Steam />}
      {folded && !closed && !wide && (
        <div className="baking">
          <p className="status status--cover" role="status">
            틀이 비어 있어요 · 폰을 펴서 반죽을 부어요
          </p>
        </div>
      )}
      {closed && (
        <div className="baking">
          <BakeTimer
            elapsedMs={now - (game.mold.closedAt ?? now)}
            bonusMs={perfectBonusMs(game)}
            unitMs={bakeUnitMs(game)}
          />
          {/* On the cover screen this is the only status; on the wide screen it repeats the one under the lid. */}
          <p
            className="status status--cover"
            role={wide ? undefined : 'status'}
            aria-hidden={wide || undefined}
          >
            {message}
          </p>
        </div>
      )}
      {lid}
      {drag && (
        <div
          className={`ghost ghost--${drag.tool === 'kettle' ? 'kettle' : 'spoon'} ${pour ? 'is-pouring' : ''}`}
          style={{ left: drag.x, top: drag.y }}
          aria-hidden
        >
          {drag.tool === 'kettle' ? (
            <Kettle pouring={pour !== null} />
          ) : (
            <Spoon color={FILLING_COLOR[drag.tool]} />
          )}
        </div>
      )}
      {bag && bagOrder && (
        <Bag
          order={bagOrder}
          title={orderTitle(bagOrder)}
          breads={bag.ids.flatMap((id) => game.tray.filter((x) => x.id === id))}
          sealing={sealing}
          shake={shake}
          dropOver={!!trash.drag?.overBag}
          mistake={bag.ids.length === bagOrder.count && !ready}
          onRemove={(id) => {
            if (sealing) return;
            onCue?.('pop');
            setBag({ orderId: bag.orderId, ids: bagRemove(bag.ids, id) });
          }}
          onAuto={() => {
            const ids = bagFill(bagOrder, game.tray, bag.ids);
            if (ids.length < bagOrder.count)
              setNotice({
                text: `${orderTitle(bagOrder)} 붕어빵이 ${bagOrder.count - ids.length}개 더 필요해요`,
                kind: 'warn',
              });
            setBag({ orderId: bag.orderId, ids });
          }}
          onHandOver={() => {
            handedOver.current = true;
            handOver(bagOrder, bag.ids);
            closeBag();
          }}
          onClose={closeBag}
        />
      )}
      {perfectNow && <div className="sparkle" aria-hidden />}
      {notice && (
        <p
          className={`notice notice--${notice.kind}`}
          role={notice.kind === 'warn' ? 'alert' : undefined}
          aria-live={notice.kind === 'sale' ? 'polite' : undefined}
        >
          {notice.text}
        </p>
      )}
    </div>
  );
}
