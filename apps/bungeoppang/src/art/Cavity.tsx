import { BODY, FINS, GILL, RAYS, SCALES, TAIL, VIEWBOX } from './shapes.ts';

/** One fish-shaped hollow in the cast-iron plate, with engraved scales that catch the light. */
export function Cavity() {
  return (
    <svg className="cavity" viewBox={VIEWBOX} aria-hidden focusable="false">
      <g fill="none" stroke="#6e6762" strokeWidth="3" opacity=".8" transform="translate(-1 -1.4)">
        <path d={BODY} />
        <path d={TAIL} />
        <path d={FINS} />
      </g>
      <g fill="url(#bp-hole)" stroke="#0a0908" strokeWidth="1.5">
        <path d={FINS} />
        <path d={TAIL} />
        <path d={BODY} />
      </g>
      <g fill="none" strokeLinecap="round" strokeWidth="2.6">
        <g stroke="#3d3835" transform="translate(0 1.2)">
          <path d={SCALES} />
          <path d={GILL} />
          <path d={RAYS} />
        </g>
        <g stroke="#0d0b0a">
          <path d={SCALES} />
          <path d={GILL} />
          <path d={RAYS} />
        </g>
      </g>
      <circle cx="24" cy="44" r="5" fill="#0a0908" />
    </svg>
  );
}
