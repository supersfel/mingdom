import { stills } from './render.ts';

/** Usage: render-sample <Card|Story|Top3> <seconds,comma> → out/stills/*.png */
const id = process.argv[2] ?? 'Card';
const secs = (process.argv[3] ?? '0.5,2,6,13,20').split(',').map(Number);
console.log((await stills(id, 'out/stills', secs)).join('\n'));
