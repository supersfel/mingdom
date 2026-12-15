import { useRef, useState, type ReactNode } from 'react';

/** Where a dragged row would land, given the vertical centres of every draggable row. */
export function dropIndex(centres: number[], from: number, y: number): number {
  let index = 0;
  centres.forEach((c, i) => {
    if (i !== from && c < y) index += 1;
  });
  return index;
}

interface Drag {
  id: string;
  from: number;
  startY: number;
  dy: number;
  centres: number[];
}

export interface ListItem {
  key: string;
  /** Set for rows that can be dragged (my places); fixed things have none. */
  dragId?: string;
}

/**
 * A day as one list. Rows with a dragId reorder by dragging the ⠿ handle (touch or mouse);
 * the drop index counts draggable rows only, so fixed rows in between never get in the way.
 */
export function CourseList({
  items,
  label,
  nameOf,
  onMove,
  renderRow,
}: {
  items: ListItem[];
  label: string;
  nameOf: (id: string) => string;
  onMove: (id: string, toIndex: number) => void;
  renderRow: (item: ListItem, handle: ReactNode) => ReactNode;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragIds = items.flatMap((i) => (i.dragId ? [i.dragId] : []));

  const start = (id: string, clientY: number) => {
    const rows = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>(':scope > [data-drag-row]') ?? [],
    );
    const centres = rows.map((row) => {
      const r = row.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    setDrag({ id, from: dragIds.indexOf(id), startY: clientY, dy: 0, centres });
  };
  const finish = () => {
    if (!drag) return;
    const c = drag.centres[drag.from] ?? 0;
    onMove(drag.id, dropIndex(drag.centres, drag.from, c + drag.dy));
    setDrag(null);
  };

  return (
    <ol className="course-list" aria-label={label} ref={listRef}>
      {items.map((item) => {
        const id = item.dragId;
        const dragging = !!id && drag?.id === id;
        const handle = id ? (
          <button
            type="button"
            className="course-handle"
            aria-label={`${nameOf(id)} 끌어서 순서 바꾸기`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              start(id, e.clientY);
            }}
            onPointerMove={(e) => {
              if (drag && dragging) setDrag({ ...drag, dy: e.clientY - drag.startY });
            }}
            onPointerUp={finish}
            onPointerCancel={() => setDrag(null)}
          >
            ⠿
          </button>
        ) : null;
        return (
          <li
            key={item.key}
            data-drag-row={id ? '' : undefined}
            className={`course-item ${id ? '' : item.key.startsWith('gap:') ? 'course-item--gap' : item.key.startsWith('sec:') ? 'course-item--sec' : 'course-item--fixed'} ${dragging ? 'is-dragging' : ''}`}
            style={dragging ? { transform: `translateY(${drag.dy}px)` } : undefined}
          >
            {renderRow(item, handle)}
          </li>
        );
      })}
    </ol>
  );
}
