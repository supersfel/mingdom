import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { fileURLToPath } from 'node:url';

const entryPoint = fileURLToPath(new URL('../remotion/index.ts', import.meta.url));

/** Bundles the reels once; `publicDir` holds the voice clips the reel plays. */
export const bundleReels = (publicDir?: string) =>
  bundle({ entryPoint, ...(publicDir ? { publicDir } : {}) });

/**
 * Renders one composition to an mp4 (H.264, the format every app accepts).
 * With `thumb`, also saves a JPEG cover frame from the same bundle.
 */
export async function render(
  id: string,
  out: string,
  inputProps: Record<string, unknown> = {},
  publicDir?: string,
  thumb?: { file: string; at: number },
) {
  const serveUrl = await bundleReels(publicDir);
  const composition = await selectComposition({ serveUrl, id, inputProps });
  await renderMedia({
    composition,
    serveUrl,
    codec: 'h264',
    outputLocation: out,
    inputProps,
    crf: 18,
  });
  if (thumb)
    await renderStill({
      composition,
      serveUrl,
      output: thumb.file,
      inputProps,
      imageFormat: 'jpeg',
      jpegQuality: 82,
      scale: 0.5,
      frame: Math.min(composition.durationInFrames - 1, Math.round(thumb.at * composition.fps)),
    });
  return out;
}

/** Still frames at the given seconds, to look at a reel without watching it. */
export async function stills(
  id: string,
  dir: string,
  seconds: number[],
  inputProps: Record<string, unknown> = {},
  publicDir?: string,
) {
  const serveUrl = await bundleReels(publicDir);
  const composition = await selectComposition({ serveUrl, id, inputProps });
  const files: string[] = [];
  for (const s of seconds) {
    const output = `${dir}/${id}-${String(s).replace('.', '_')}s.png`;
    await renderStill({
      composition,
      serveUrl,
      output,
      inputProps,
      frame: Math.min(composition.durationInFrames - 1, Math.round(s * composition.fps)),
      scale: 0.5,
    });
    files.push(output);
  }
  return files;
}
