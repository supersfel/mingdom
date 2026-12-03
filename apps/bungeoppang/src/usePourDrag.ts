import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { BATTER_COST, FILLING_COST } from './game/economy.ts';
import { FILLING_NAME } from './game/labels.ts';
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
    if (p && p.ms > 0) update((g) => pourInto(g, p.slot, p.ms));
    setPouring(null);
  }, [update]);

  /** The finger moved to `over`: keep pouring there, or move the stream to another cavity. */
  const aim = useCallback(
    (over: number | null, at: number) => {
      const d = dragRef.current;
      if (!d || d.tool !== 'kettle') return;
      flush(at);
      if (pourRef.current?.slot === over) return;
      commit();
      if (over === null) return;
      const g = gameRef.current;
      if (!canPour(g, over)) return;
      if (g.mold.slots[over]?.stage === 'empty' && g.money < BATTER_COST) {
        if (warned.current !== over) warn(`반죽값 ${BATTER_COST}원이 모자라요`);
        warned.current = over;
        return;
      }
      lastAt.current = at;
      setPouring({ slot: over, ms: 0 });
    },
    [commit, flush, warn],
  );

  const start = useCallback((tool: Tool, e: ReactPointerEvent) => {
    if (gameRef.current.mold.closedAt !== null) return;
    e.preventDefault();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    warned.current = null;
    const next = { tool, x: e.clientX, y: e.clientY, over: null };
    dragRef.current = next;
    setDrag(next);
  }, []);

  const active = drag !== null;
  useEffect(() => {
    if (!active) return;
    const move = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const over = slotAt(e.clientX, e.clientY);
      const next = { ...d, x: e.clientX, y: e.clientY, over };
      dragRef.current = next;
      setDrag(next);
      aim(over, Date.now());
    };
    const end = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const over = slotAt(e.clientX, e.clientY);
      if (d.tool === 'kettle') {
        aim(over, Date.now());
        commit();
      } else if (over !== null) {
        drop(d.tool, over);
      }
      dragRef.current = null;
      setDrag(null);
    };
    const drop = (filling: Filling, i: number) => {
      const g = gameRef.current;
      const slot = g.mold.slots[i];
      if (!slot || !canPour(g, i)) return;
      if (slot.stage === 'empty') return warn('먼저 주전자로 반죽을 부어요');
      if (slot.stage !== 'batter') return warn('소는 반죽 위에 한 번만 넣어요');
      if (g.money < FILLING_COST[filling])
        return warn(`${FILLING_NAME[filling]} 값 ${FILLING_COST[filling]}원이 모자라요`);
      update((s) => addFilling(s, i, filling));
    };
    // While the finger rests over a cavity no events come, so the batter keeps rising per frame.
    let frame = 0;
    const tick = () => {
      if (pourRef.current) flush(Date.now());
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, [active, aim, commit, flush, update, warn]);

  return { drag, pour, start };
}
