/** When each picture of a long-form video is on screen, and where its maps point (#779). */
import type { LongShot, MapStop } from './long.ts';
import type { PhotoMark } from './mark.ts';

/** No picture keeps the same framing longer than this (seconds): viewers called stills boring. */
export const MAX_STILL = 2.5;
/** Framings a long shot steps through; Long.tsx says what each looks like. */
export const VIEWS = 4;

export interface Cut {
  /** Whose photo it is. */
  key: string;
  where?: string;
  /** The part of the photo to keep in the frame (LongPicture.at). */
  at?: string;
  /** The circle and name on it (LongPicture.mark). */
  mark?: PhotoMark;
  start: number;
  end: number;
  /** Which framing, 0..VIEWS-1: 0 is the whole picture. */
  view: number;
}

/** Shots on the clock, the long ones cut into reframed pieces. Seconds; no gaps between them. */
export function cutsOf(
  shots: LongShot[],
  clips: { key: string; start: number }[],
  duration: number,
): Cut[] {
  const index = new Map(clips.map((c, i) => [c.key, i]));
  const startOf = (shot: LongShot | undefined) => {
    // A line's first picture comes in with `from`; the later ones share the line's own time.
    const i = index.get((shot?.part ? shot.line : shot?.from) ?? '');
    if (shot === undefined || i === undefined) return duration;
    const start = clips[i]!.start;
    return start + (shot.part / shot.parts) * ((clips[i + 1]?.start ?? duration) - start);
  };
  return shots.flatMap((shot, i) => {
    const start = startOf(shot);
    const length = startOf(shots[i + 1]) - start;
    if (length <= 0) return [];
    const n = Math.ceil(length / MAX_STILL);
    return Array.from({ length: n }, (_, k) => ({
      key: shot.key,
      ...(shot.where && { where: shot.where }),
      ...(shot.at && { at: shot.at }),
      ...(shot.mark && { mark: shot.mark }),
      start: start + (length * k) / n,
      end: start + (length * (k + 1)) / n,
      view: k % VIEWS,
    }));
  });
}

export interface MapView {
  /** Pixels per degree. */
  scale: number;
  top: number;
  /** Left edges of the world picture, repeated so the date line is not an edge. */
  lefts: number[];
  points: { name: string; x: number; y: number }[];
}

/** Closest zoom: past this the 8192px world picture turns to mush. */
const MAX_SCALE = 40;

/** Places the stops on an equirectangular world, going the short way round between them. */
export function mapView(stops: MapStop[], width: number, height: number): MapView {
  const lons: number[] = [];
  for (const s of stops) {
    const last = lons.at(-1) ?? s.lon;
    lons.push(last + ((((s.lon - last + 180) % 360) + 360) % 360) - 180);
  }
  const lats = stops.map((s) => s.lat);
  const mid = (v: number[]) => (Math.min(...v) + Math.max(...v)) / 2;
  const span = (v: number[]) => Math.max(...v) - Math.min(...v);
  const fit = Math.min((width * 0.62) / span(lons), (height * 0.4) / span(lats), MAX_SCALE);
  // Never so far out that the world is smaller than the frame.
  const scale = Math.max(fit, width / 360, height / 180);
  // The middle sits a little high: subtitles are at the bottom.
  const wanted = height * 0.44 - (90 - mid(lats)) * scale;
  const top = Math.min(0, Math.max(height - 180 * scale, wanted));
  const left = width / 2 - (mid(lons) + 180) * scale;
  const world = 360 * scale;
  const lefts = [-2, -1, 0, 1, 2]
    .map((n) => left + n * world)
    .filter((l) => l < width && l + world > 0);
  return {
    scale,
    top,
    lefts,
    points: stops.map((s, i) => ({
      name: s.name,
      x: left + (lons[i]! + 180) * scale,
      y: top + (90 - s.lat) * scale,
    })),
  };
}
