import { resolve } from 'node:path';
import { SAMPLES, type Format } from '../script.ts';
import { fakeTrack } from '../track.ts';
import { findPhotos } from './photos.ts';
import { stills } from './render.ts';

/**
 * Usage: render-sample <Card|Story|Top3> <seconds,comma> [--photos] → out/stills/*.png
 * `--photos` looks up real photos for the sample first (needs the internet).
 */
const id = process.argv[2] ?? 'Card';
const secs = (process.argv[3] ?? '0.5,2,6,13,20').split(',').map(Number);
let props: Record<string, unknown> = {};
let publicDir: string | undefined;
if (process.argv.includes('--photos')) {
  const format = id.toLowerCase() as Format;
  const script = SAMPLES[format];
  publicDir = resolve(`out/photos-${format}`);
  props = { script, track: fakeTrack(script), photos: await findPhotos(script, publicDir) };
}
console.log((await stills(id, 'out/stills', secs, props, publicDir)).join('\n'));
