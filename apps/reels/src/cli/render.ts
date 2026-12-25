import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { fileURLToPath } from 'node:url';

const entryPoint = fileURLToPath(new URL('../remotion/index.ts', import.meta.url));

/** Bundles the reels once; `publicDir` holds the voice clips the reel plays. */
/**
 * A browser already on the machine (cloud sessions cannot download Remotion's own one), e.g.
 * REMOTION_BROWSER=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
 */
const browser = process.env.REMOTION_BROWSER
  ? { browserExecutable: process.env.REMOTION_BROWSER }
  : {};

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
  thumb?: { file: string; at: number; props?: Record<string, unknown>; scale?: number },
  crf = 18,
) {
  const serveUrl = await bundleReels(publicDir);
  const composition = await selectComposition({ serveUrl, id, inputProps, ...browser });
  await renderMedia({
    composition,
    serveUrl,
    ...browser,
    codec: 'h264',
    outputLocation: out,
    inputProps,
    crf,
  });
  if (thumb)
    await renderStill({
      ...browser,
      // The frame is drawn with the composition's props; inputProps alone would change nothing.
      composition: { ...composition, props: { ...composition.props, ...thumb.props } },
      serveUrl,
      output: thumb.file,
      inputProps: { ...inputProps, ...thumb.props },
      imageFormat: 'jpeg',
      jpegQuality: 82,
      scale: thumb.scale ?? 0.5,
      frame: Math.min(composition.durationInFrames - 1, Math.round(thumb.at * composition.fps)),
    });
  return out;
}

/** One still of a page-like composition (the life shot sheet, #755) as a JPEG. */
export async function page(
  id: string,
  output: string,
  inputProps: Record<string, unknown>,
  publicDir: string,
) {
  const serveUrl = await bundleReels(publicDir);
  const composition = await selectComposition({ serveUrl, id, inputProps, ...browser });
  await renderStill({
    ...browser,
    composition,
    serveUrl,
    output,
    inputProps,
    imageFormat: 'jpeg',
    jpegQuality: 80,
  });
  return output;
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
  const composition = await selectComposition({ serveUrl, id, inputProps, ...browser });
  const files: string[] = [];
  for (const s of seconds) {
    const output = `${dir}/${id}-${String(s).replace('.', '_')}s.png`;
    await renderStill({
      ...browser,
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
