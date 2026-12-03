import { Bun } from './art/Bun.tsx';
import { breadName } from './game/labels.ts';
import type { Bread, Order } from './game/types.ts';

/**
 * The paper bag for one customer (#158): it opens over the stall, the baker puts breads in
 * (tap or drag from the rack), and when it holds exactly what was ordered it folds shut and
 * goes to the customer by itself.
 */
export function Bag({
  order,
  title,
  breads,
  sealing,
  shake,
  dropOver,
  mistake,
  onRemove,
  onAuto,
  onHandOver,
  onClose,
}: {
  order: Order;
  /** What they asked for, e.g. "팥 3개 · 테두리 바삭". */
  title: string;
  /** What is in the bag now. */
  breads: Bread[];
  /** Full and right: the flap is folding down. */
  sealing: boolean;
  /** Counts up each time a wrong bread is turned away, to replay the shake. */
  shake: number;
  /** A bread is being dragged over the bag. */
  dropOver: boolean;
  /** Full, but not with what they ordered (a mistake is in there): hand over only on purpose. */
  mistake: boolean;
  onRemove: (id: number) => void;
  onAuto: () => void;
  onHandOver: () => void;
  onClose: () => void;
}) {
  const left = order.count - breads.length;
  const places = Array.from({ length: order.count }, (_, i) => breads[i] ?? null);
  return (
    <section
      className={`bag ${sealing ? 'is-sealing' : ''} ${dropOver ? 'is-over' : ''} ${shake > 0 ? `is-shaking-${shake % 2}` : ''} ${order.bulk ? 'bag--bulk' : ''}`}
      data-bag
      role="dialog"
      aria-label={`${title} 봉투`}
    >
      <button type="button" className="bag__close" aria-label="봉투 닫기" onClick={onClose}>
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
          <path
            d="M6 6l12 12M18 6 6 18"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <div className="bag__flap" aria-hidden />
      <p className="bag__want">{title}</p>
      <ul className="bag__places" aria-label="봉투 안">
        {places.map((b, i) => (
          <li key={i}>
            {b ? (
              <button
                type="button"
                className={`bag__bread ${order.edge === undefined || b.wings === (order.edge === 'with') ? '' : 'is-off'}`}
                aria-label={`${breadName(b)} 빼기`}
                onClick={() => onRemove(b.id)}
              >
                <Bun
                  look={b.doneness}
                  filling={b.filling}
                  wings={!!b.wings}
                  thin={!!b.thin}
                  open={!!b.open}
                  hollow={!!b.hollow}
                />
              </button>
            ) : (
              <span className="bag__place" aria-hidden>
                <Bun look="perfect" filling={order.filling} wings={order.edge === 'with'} />
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="bag__count" aria-live="polite">
        {sealing
          ? '딱 맞아요! 건네요'
          : mistake
            ? '이걸 줘도 될까요?'
            : left > 0
              ? `${breads.length} / ${order.count}개 · ${left}개 더 담아요`
              : `${breads.length} / ${order.count}개`}
      </p>
      {!sealing && (
        <div className="bag__actions">
          {mistake ? (
            <button type="button" className="bag__btn bag__btn--warn" onClick={onHandOver}>
              그래도 건네기
            </button>
          ) : (
            <button type="button" className="bag__btn" onClick={onAuto}>
              알아서 담기
            </button>
          )}
        </div>
      )}
    </section>
  );
}
