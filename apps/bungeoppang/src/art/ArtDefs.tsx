/**
 * Shared gradients and filters for the mold and bread drawings. Rendered once so the
 * many small SVGs on screen can reference them by id instead of repeating them.
 */
const tone = (id: string, stops: [number, string][]) => (
  <radialGradient id={id} cx=".45" cy=".38" r=".75">
    {stops.map(([o, c]) => (
      <stop key={o} offset={o} stopColor={c} />
    ))}
  </radialGradient>
);

export function ArtDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden focusable="false">
      <defs>
        <filter id="bp-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="3" />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .35 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <filter id="bp-crust" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="8" />
          <feColorMatrix values="0 0 0 0 .45  0 0 0 0 .22  0 0 0 0 .05  0 0 0 .5 -.05" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <filter id="bp-drop">
          <feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#000" floodOpacity=".45" />
        </filter>
        <radialGradient id="bp-hole" cx=".45" cy=".35" r=".75">
          <stop offset="0" stopColor="#2b2725" />
          <stop offset=".7" stopColor="#171412" />
          <stop offset="1" stopColor="#0b0a09" />
        </radialGradient>
        {tone('bp-batter', [
          [0, '#fff5de'],
          [0.8, '#f6e2b6'],
          [1, '#e9cd93'],
        ])}
        {tone('bp-raw', [
          [0, '#fdeec6'],
          [0.7, '#f1d394'],
          [1, '#d9ad62'],
        ])}
        {tone('bp-perfect', [
          [0, '#f7c46a'],
          [0.55, '#e49a3c'],
          [0.9, '#bf6e22'],
          [1, '#9a5418'],
        ])}
        {tone('bp-overdone', [
          [0, '#c98a45'],
          [0.6, '#9a5620'],
          [1, '#5e2f0e'],
        ])}
        {tone('bp-burnt', [
          [0, '#5a3f30'],
          [0.6, '#2e1f17'],
          [1, '#140d09'],
        ])}
        <linearGradient id="bp-wing-batter" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#f8e8c6" />
          <stop offset="1" stopColor="#eed6a6" />
        </linearGradient>
        <linearGradient id="bp-wing-baked" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#d48b39" />
          <stop offset="1" stopColor="#a9601f" />
        </linearGradient>
        <linearGradient id="bp-wing-dark" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#6b3a17" />
          <stop offset="1" stopColor="#2a160a" />
        </linearGradient>
      </defs>
    </svg>
  );
}
