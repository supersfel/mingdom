import { Bun } from './art/Bun.tsx';
import { breadName } from './game/labels.ts';
import type { Bread, Order } from './game/types.ts';

/** Where the breads stand in the bag: left to right, each leaning a little differently. */
function standing(i: number, n: number) {
  const size = n <= 3 ? 1 : n <= 5 ? 0.86 : 0.72;
  const step = n === 1 ? 0 : Math.min(25, 52 / (n - 1));
  const cx = 50 + (i - (n - 1) / 2) * step;
  const lean = [-9, 7, -4, 10, -11, 5, -7, 9][i % 8] ?? 0;
  const lift = [0, -5, 3, -3, 4, -6, 2, -2][i % 8] ?? 0;
  return {
    left: `${cx - 23 * size}%`,
    top: `${((52 + lift - 28 * size) / 240) * 100}%`,
    width: `${46 * size}%`,
    rotate: `${90 + lean}deg`,
    zIndex: 2 + (i % 2),
  };
}

/** The front of a kraft paper bag: crumpled paper with a folded lip, side gussets and a stamp. */
function PaperFront() {
  const body =
    'M3 60 Q30 54 62 58 T122 56 T197 60 L198 224 Q198 238 184 238 L16 238 Q2 238 2 224 Z';
  return (
    <svg className="bag__front" viewBox="0 0 200 240" aria-hidden focusable="false">
      <defs>
        <linearGradient id="bag-kraft" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#c4935a" />
          <stop offset=".45" stopColor="#e1b980" />
          <stop offset=".8" stopColor="#d6ac72" />
          <stop offset="1" stopColor="#bd8c53" />
        </linearGradient>
        <linearGradient id="bag-gusset" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#6b4420" stopOpacity=".38" />
          <stop offset="1" stopColor="#6b4420" stopOpacity="0" />
        </linearGradient>
        <filter id="bag-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="5" />
          <feColorMatrix values="0 0 0 0 .35  0 0 0 0 .2  0 0 0 0 .05  0 0 0 .5 -.12" />
        </filter>
        <clipPath id="bag-clip">
          <path d={body} />
        </clipPath>
      </defs>
      <g filter="drop-shadow(0 6px 8px rgb(0 0 0 / .45))">
        <path d={body} fill="url(#bag-kraft)" />
      </g>
      <g clipPath="url(#bag-clip)">
        <rect width="200" height="240" filter="url(#bag-grain)" />
        {/* side gussets: the paper folds in at both edges */}
        <rect x="2" y="56" width="26" height="184" fill="url(#bag-gusset)" />
        <rect
          x="172"
          y="56"
          width="26"
          height="184"
          fill="url(#bag-gusset)"
          transform="translate(370 0) scale(-1 1)"
        />
        <path d="M28 60 V238 M172 60 V238" stroke="#7a5128" strokeWidth="1.2" opacity=".35" />
        <path d="M29.5 60 V238 M173.5 60 V238" stroke="#fff3d6" strokeWidth="1" opacity=".35" />
        {/* the folded-over lip of the opening */}
        <path
          d="M2 60 Q30 54 62 58 T122 56 T198 60 V74 Q100 82 2 74 Z"
          fill="#ecc994"
          opacity=".85"
        />
        <path
          d="M2 74 Q100 82 198 74"
          fill="none"
          stroke="#9a6b38"
          strokeWidth="1.6"
          opacity=".55"
        />
        {/* the crease across the bottom and crumples */}
        <path
          d="M2 212 Q100 220 198 212"
          fill="none"
          stroke="#7a5128"
          strokeWidth="1.4"
          opacity=".3"
        />
        <path
          d="M2 214 Q100 222 198 214"
          fill="none"
          stroke="#fff3d6"
          strokeWidth="1"
          opacity=".3"
        />
        <g fill="none" strokeLinecap="round">
          <path d="M46 98 l14 20 l-6 16 l12 18" stroke="#fff3d6" strokeWidth="1.4" opacity=".35" />
          <path d="M150 92 l-10 22 l8 14" stroke="#7a5128" strokeWidth="1.2" opacity=".25" />
          <path d="M140 168 l12 12 l-4 18" stroke="#fff3d6" strokeWidth="1.3" opacity=".3" />
          <path d="M60 188 l-8 14 l10 12" stroke="#7a5128" strokeWidth="1.1" opacity=".22" />
        </g>
      </g>
      {/* a plain fish stamp in brown ink, low on the bag */}
      <g transform="translate(70 178) scale(.45)" fill="#9c3d1d" opacity=".5">
        <path d="M8 52 C8 30 34 12 72 12 C102 12 122 26 130 40 L150 22 L150 78 L130 60 C122 74 102 88 72 88 C34 88 8 74 8 52Z" />
        <circle cx="28" cy="46" r="4.5" fill="#e1b980" />
      </g>
    </svg>
  );
}

/** The dark inside of the opening, and the back wall of the bag behind the breads. */
function PaperBack() {
  return (
    <svg className="bag__back" viewBox="0 0 200 240" aria-hidden focusable="false">
      <path d="M8 48 Q100 36 192 48 L198 62 Q100 50 2 62 Z" fill="#a8763f" />
      <path d="M2 62 Q30 54 62 58 T122 56 T198 62 L198 80 Q100 92 2 80 Z" fill="#3a2410" />
      <path d="M10 66 Q100 58 190 66" fill="none" stroke="#7a5128" strokeWidth="2" opacity=".5" />
    </svg>
  );
}

/**
 * The paper bag for one customer (#158): it opens over the stall, the baker puts breads in
 * (tap or drag from the rack) and they stand in it with their heads out; when it holds exactly
 * what was ordered the top folds over and the bag goes to the customer.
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
  /** Full and right: the top is folding over. */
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
  const [want, edge] = title.split(' · ');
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
      <div className="bag__paper">
        <PaperBack />
        <ul className="bag__stack" aria-label="봉투 안">
          {breads.map((b, i) => {
            const { zIndex, ...pos } = standing(i, order.count);
            return (
              <li key={b.id} style={{ ...pos, zIndex }}>
                <button
                  type="button"
                  className="bag__bread"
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
              </li>
            );
          })}
        </ul>
        <PaperFront />
        <div className="bag__label">
          <p className="bag__want">
            {want}
            {order.bulk && <span className="bag__tag bag__tag--bulk">단체</span>}
          </p>
          {edge && <p className="bag__tag">{edge}</p>}
          <p className="bag__count" aria-live="polite">
            {sealing
              ? '딱 맞아요! 건네요'
              : mistake
                ? '이걸 줘도 될까요?'
                : left > 0
                  ? `${breads.length} / ${order.count}개 · ${left}개 더 담아요`
                  : `${breads.length} / ${order.count}개`}
          </p>
        </div>
        <div className="bag__fold" aria-hidden />
      </div>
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
