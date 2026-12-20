import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { BATTER_COST, canAfford, DEBT_LIMIT, FILLING_COST } from './game/economy.ts';
import { FILLING_NAME } from './game/labels.ts';
import { POUR_GRACE_MS, POUR_REST_PX } from './game/pour.ts';
import { addFilling, ashIn, freshIn, pourInto } from './game/state.ts';
import type { Filling, GameState } from './game/types.ts';

export type Tool = 'kettle' | Filling;

export interface DragState {
  tool: Tool;
  x: number;
  y: number;
  /** The cavity under the finger, if any. */
  over: number | null;
}

/** Batter poured so far into one cavity during this hold (committed when the kettle moves on). */
export interface PourState {
  slot: number;
  ms: number;
}

/** The cavity under a screen point: cells carry `data-slot`, the dragged tool ignores the pointer. */
function slotAt(x: number, y: number): number | null {
  const hit = document.elementFromPoint?.(x, y)?.closest<HTMLElement>('[data-slot]');
  const n = hit ? Number(hit.dataset.slot) : NaN;
  return Number.isInteger(n) ? n : null;
}

function canPour(g: GameState, i: number): boolean {
  const slot = g.mold.slots[i];
  return g.mold.closedAt === null && !!slot && !freshIn(g, i) && !ashIn(g, i);
}

/**
 * Dragging the kettle or a spoonful of filling over the mold. Holding the kettle over a cavity
 * pours for as long as it stays there; dropping a spoon on a cavity with batter adds the filling.
 */
export function usePourDrag({
  game,
  update,
  warn,
}: {
  game: GameState;
  update: (change: (g: GameState) => GameState) => void;
  warn: (text: string) => void;
}) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const [pour, setPour] = useState<PourState | null>(null);
  const gameRef = useRef(game);
  gameRef.current = game;
  const dragRef = useRef<DragState | null>(null);
  const pourRef = useRef<PourState | null>(null);
  const lastAt = useRef(0);
  const warned = useRef<number | null>(null);
  /** Where the finger settled over the cavity: until batter flows, moving off this spot restarts the wait. */
  const restAt = useRef({ x: 0, y: 0 });

  const setPouring = (next: PourState | null) => {
    pourRef.current = next;
    setPour(next);
  };

  /** Adds the time since the last look to the cavity being poured into. */
  const flush = useCallback((at: number) => {
    const p = pourRef.current;
    const dt = Math.max(0, at - lastAt.current);
    lastAt.current = at;
    if (p && dt > 0) setPouring({ slot: p.slot, ms: p.ms + dt });
  }, []);

  const commit = useCallback(() => {
    const p = pourRef.current;
    if (p && p.ms >= POUR_GRACE_MS) update((g) => pourInto(g, p.slot, p.ms));
    setPouring(null);
  }, [update]);

  /** The finger moved to `over`: keep pouring there, or move the stream to another cavity. */
  const aim = useCallback(
    (over: number | null, at: number, x: number, y: number) => {
      const d = dragRef.current;
      if (!d || d.tool !== 'kettle') return;
      flush(at);
      const p = pourRef.current;
      if (p?.slot === over) {
        // Still gliding across the cavity, not resting on it: no batter yet (#665).
        if (
          p.ms < POUR_GRACE_MS &&
          Math.hypot(x - restAt.current.x, y - restAt.current.y) > POUR_REST_PX
        ) {
          restAt.current = { x, y };
          setPouring({ slot: p.slot, ms: 0 });
        }
        return;
      }
      commit();
      if (over === null) return;
      const g = gameRef.current;
      if (!canPour(g, over)) return;
      if (g.mold.slots[over]?.stage === 'empty' && !canAfford(g, BATTER_COST)) {
        if (warned.current !== over)
          warn(`빚 한도 ${DEBT_LIMIT.toLocaleString('ko-KR')}원이 차서 반죽을 못 사요`);
        warned.current = over;
        return;
      }
      lastAt.current = at;
      restAt.current = { x, y };
      setPouring({ slot: over, ms: 0 });
    },
    [commit, flush, warn],
  );

  // The latest handlers, so window listeners added at pointerdown always call fresh closures.
  const handlers = useRef({ aim, commit, flush, update, warn });
  handlers.current = { aim, commit, flush, update, warn };
  const stopRef = useRef<() => void>(() => {});

  const drop = (filling: Filling, i: number) => {
    const { update, warn } = handlers.current;
    const g = gameRef.current;
    const slot = g.mold.slots[i];
    if (!slot || !canPour(g, i)) return;
    if (slot.stage === 'empty') return warn('먼저 주전자로 반죽을 부어요');
    if (slot.stage !== 'batter') return warn('소는 반죽 위에 한 번만 넣어요');
    if (!canAfford(g, FILLING_COST[filling]))
      return warn(
        `${FILLING_NAME[filling]} · 빚 한도 ${DEBT_LIMIT.toLocaleString('ko-KR')}원이 차서 못 사요`,
      );
    update((s) => addFilling(s, i, filling));
  };

  const start = useCallback((tool: Tool, e: ReactPointerEvent) => {
    if (gameRef.current.mold.closedAt !== null) return;
    e.preventDefault();
    try {
      (e.target as Element).setPointerCapture?.(e.pointerId);
    } catch {
      // not an active pointer (synthetic event): window listeners still follow it
    }
    stopRef.current();
    warned.current = null;
    const next = { tool, x: e.clientX, y: e.clientY, over: null };
    dragRef.current = next;
    setDrag(next);

    // Listen from this very moment: a quick tap may let go before React renders again.
    const move = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const over = slotAt(ev.clientX, ev.clientY);
      const moved = { ...d, x: ev.clientX, y: ev.clientY, over };
      dragRef.current = moved;
      setDrag(moved);
      handlers.current.aim(over, Date.now(), ev.clientX, ev.clientY);
    };
    const end = (ev: PointerEvent) => {
      const d = dragRef.current;
      stop();
      if (!d) return;
      const over = slotAt(ev.clientX, ev.clientY);
      if (d.tool === 'kettle') {
        handlers.current.aim(over, Date.now(), ev.clientX, ev.clientY);
        handlers.current.commit();
      } else if (over !== null) {
        drop(d.tool, over);
      }
      dragRef.current = null;
      setDrag(null);
    };
    // While the finger rests over a cavity no events come, so the batter keeps rising per frame.
    let frame = 0;
    const tick = () => {
      if (pourRef.current) handlers.current.flush(Date.now());
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      stopRef.current = () => {};
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    stopRef.current = stop;
  }, []);

  useEffect(() => () => stopRef.current(), []);

  // Until the kettle has rested long enough, nothing flows: no rising batter, no pouring sound.
  return { drag, pour: pour && pour.ms >= POUR_GRACE_MS ? pour : null, start };
}
