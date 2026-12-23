import { resolve } from 'node:path';
import { SAMPLES, type Format } from '../script.ts';
import { fakeTrack } from '../track.ts';
import { findCommons, findPhotos } from './photos.ts';
import { stills } from './render.ts';

/**
 * Usage: render-sample <Card|Story|Top3|Toon|Life> <seconds,comma> [--photos] → out/stills/*.png
 * `--photos` looks up real photos for the sample first (needs the internet).
 * `--title <text>` swaps the sample title, which picks a different look (#296).
 */
const id = process.argv[2] ?? 'Card';
const secs = (process.argv[3] ?? '0.5,2,6,13,20').split(',').map(Number);
const at = process.argv.indexOf('--title');
const format = id.toLowerCase() as Format;
const script = at > 0 ? { ...SAMPLES[format], title: process.argv[at + 1] ?? '' } : SAMPLES[format];
let props: Record<string, unknown> = at > 0 ? { script, track: fakeTrack(script), photos: {} } : {};
let publicDir: string | undefined;
if (process.argv.includes('--photos')) {
  publicDir = resolve(`out/photos-${format}`);
  const find = format === 'life' ? findCommons : findPhotos;
  props = { script, track: fakeTrack(script), photos: await find(script, publicDir) };
}
const out = at > 0 ? `out/stills-${process.argv[at + 1]}` : 'out/stills';
console.log((await stills(id, out, secs, props, publicDir)).join('\n'));
