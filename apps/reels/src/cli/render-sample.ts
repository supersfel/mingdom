import { render } from './render.ts';

const out = process.argv[2] ?? 'out/hello.mp4';
console.log(await render('Hello', out));
