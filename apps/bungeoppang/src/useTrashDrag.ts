import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

export interface TrashDrag {
  id: number;
  x: number;
  y: number;
  /** The finger is over the trash can. */
  over: boolean;
  /** The finger is over the open bag. */
  overBag: boolean;
}

/** Further than this and a touch on a bread is a drag, not a tap. */
const DRAG_PX = 4;

const overTrash = (x: number, y: number) =>
  !!document.elementFromPoint?.(x, y)?.closest('[data-trash]');
const overBag = (x: number, y: number) =>
  !!document.elementFromPoint?.(x, y)?.closest('[data-bag]');

/**
 * Dragging a bread from the rack into the trash can. A short touch stays a tap (select);
 * `wasDrag()` tells the tap handler to ignore the click that ends a drag.
 */
export function useTrashDrag(onDrop: (id: number) => void, onBag?: (id: number) => void) {
  const [drag, setDrag] = useState<TrashDrag | null>(null);
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  const bagRef = useRef(onBag);
  bagRef.current = onBag;
  const dragged = useRef(false);
  const cleanup = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanup.current?.(), []);

  const start = useCallback((id: number, e: ReactPointerEvent) => {
    cleanup.current?.();
    dragged.current = false;
    const from = { x: e.clientX, y: e.clientY };
    let moving = false;
    const move = (ev: PointerEvent) => {
      if (!moving && Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < DRAG_PX) return;
      moving = true;
      dragged.current = true;
      setDrag({
        id,
        x: ev.clientX,
        y: ev.clientY,
        over: overTrash(ev.clientX, ev.clientY),
        overBag: overBag(ev.clientX, ev.clientY),
      });
    };
    const up = (ev: PointerEvent) => {
      stop();
      if (moving && overTrash(ev.clientX, ev.clientY)) dropRef.current(id);
      else if (moving && overBag(ev.clientX, ev.clientY)) bagRef.current?.(id);
      setDrag(null);
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      cleanup.current = null;
    };
    const cancel = () => {
      stop();
      setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    cleanup.current = stop;
  }, []);

  /** True once, right after a drag ended: the click that follows is not a tap. */
  const wasDrag = useCallback(() => {
    const was = dragged.current;
    dragged.current = false;
    return was;
  }, []);

  return { drag, start, wasDrag };
}
