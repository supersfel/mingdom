import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { fileURLToPath } from 'node:url';

/** Renders one composition to an mp4 (H.264, the format every app accepts). */
export async function render(id: string, out: string, inputProps: Record<string, unknown> = {}) {
  const serveUrl = await bundle({
    entryPoint: fileURLToPath(new URL('../remotion/index.ts', import.meta.url)),
  });
  const composition = await selectComposition({ serveUrl, id, inputProps });
  await renderMedia({ composition, serveUrl, codec: 'h264', outputLocation: out, inputProps });
  return out;
}
