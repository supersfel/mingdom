import { useRef, useState, type ReactNode } from 'react';
/** Where a dragged row would land, given the vertical centres of every row. */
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

/** The ordered list of one day. Rows reorder by dragging the ⠿ handle (touch or mouse). */
export function CourseList({
  ids,
  nameOf,
  onMove,
  renderRow,
}: {
  ids: string[];
  nameOf: (id: string) => string;
  onMove: (id: string, toIndex: number) => void;
  renderRow: (id: string, index: number, handle: ReactNode) => ReactNode;
}) {
  const listRef = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);

  const start = (id: string, from: number, clientY: number) => {
    const rows = Array.from(listRef.current?.children ?? []) as HTMLElement[];
    const centres = rows.map((row) => {
      const r = row.getBoundingClientRect();
      return r.top + r.height / 2;
    });
    setDrag({ id, from, startY: clientY, dy: 0, centres });
  };
  const finish = () => {
    if (!drag) return;
    const c = drag.centres[drag.from] ?? 0;
    onMove(drag.id, dropIndex(drag.centres, drag.from, c + drag.dy));
    setDrag(null);
  };

  return (
    <ol className="course-list" aria-label="코스" ref={listRef}>
      {ids.map((id, i) => {
        const dragging = drag?.id === id;
        const handle = (
          <button
            type="button"
            className="course-handle"
            aria-label={`${nameOf(id)} 끌어서 순서 바꾸기`}
            data-drag-handle={id}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              start(id, i, e.clientY);
            }}
            onPointerMove={(e) => {
              if (drag && dragging) setDrag({ ...drag, dy: e.clientY - drag.startY });
            }}
            onPointerUp={finish}
            onPointerCancel={() => setDrag(null)}
          >
            ⠿
          </button>
        );
        return (
          <li
            key={id}
            className={`course-item ${dragging ? 'is-dragging' : ''}`}
            style={dragging ? { transform: `translateY(${drag.dy}px)` } : undefined}
          >
            {renderRow(id, i, handle)}
          </li>
        );
      })}
    </ol>
  );
}
