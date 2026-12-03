import { BODY, FINS, TAIL, VIEWBOX } from './shapes.ts';

/** A bread that burnt to cinders: a crumbling black fish of ash with a last wisp of smoke. */
export function Ash() {
  return (
    <svg className="ash" viewBox={VIEWBOX} aria-hidden focusable="false">
      <g fill="#1c1917" stroke="#0a0908" strokeWidth="1.4" opacity=".95">
        <path d={FINS} />
        <path d={TAIL} />
        <path d={BODY} />
      </g>
      <g filter="url(#bp-crust)" opacity=".7">
        <path d={BODY} fill="#000" />
      </g>
      {/* Cracks where the crust fell apart */}
      <g fill="none" stroke="#5b544f" strokeWidth="1.6" strokeLinecap="round" opacity=".8">
        <path d="M44 36 l10 8 l-4 9 l12 6" />
        <path d="M82 30 l-6 12 l9 7" />
        <path d="M104 52 l-10 6 l4 10" />
      </g>
      {/* Grey ash flakes */}
      <g fill="#8b8580" opacity=".75">
        <circle cx="38" cy="58" r="2.4" />
        <circle cx="66" cy="44" r="1.8" />
        <circle cx="90" cy="62" r="2.2" />
        <circle cx="112" cy="40" r="1.6" />
        <circle cx="58" cy="66" r="1.4" />
      </g>
      <path
        className="ash__smoke"
        d="M70 24 q-6 -8 0 -14 q6 -6 0 -12"
        fill="none"
        stroke="#bdb6b0"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity=".55"
      />
    </svg>
  );
}
