import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const entryPoint = fileURLToPath(new URL('../remotion/index.ts', import.meta.url));

/**
 * A browser already on the machine (cloud sessions cannot download Remotion's own one), e.g.
 * REMOTION_BROWSER=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell
 */
const browser = process.env.REMOTION_BROWSER
  ? { browserExecutable: process.env.REMOTION_BROWSER }
  : {};

/**
 * Bundles the reels once for `use`, then deletes the bundle; `publicDir` holds the photos and
 * voice clips. Remotion copies all of those into every bundle and never removes one, so 420 of
 * them had filled 41 GB (#945). The folder is made here so a half-written bundle goes too.
 */
async function withBundle<T>(
  publicDir: string | undefined,
  use: (serveUrl: string) => Promise<T>,
): Promise<T> {
  const outDir = await mkdtemp(join(tmpdir(), 'reels-bundle-'));
  try {
    return await use(await bundle({ entryPoint, outDir, ...(publicDir ? { publicDir } : {}) }));
  } finally {
    // A file still held open must not cost the finished video.
    await rm(outDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(
      (e: Error) => console.warn(`임시 번들을 못 지웠어요: ${e.message}`),
    );
  }
}

interface Thumb {
  file: string;
  /** Seconds. */
  at: number;
  props?: Record<string, unknown>;
  scale?: number;
}

const drawThumb = (
  serveUrl: string,
  composition: Awaited<ReturnType<typeof selectComposition>>,
  inputProps: Record<string, unknown>,
  thumb: Thumb,
) =>
  renderStill({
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

/** Only the thumbnail of a video that is already rendered (#1032). */
export async function thumbnail(
  id: string,
  inputProps: Record<string, unknown>,
  publicDir: string | undefined,
  thumb: Thumb,
) {
  return withBundle(publicDir, async (serveUrl) => {
    const composition = await selectComposition({ serveUrl, id, inputProps, ...browser });
    await drawThumb(serveUrl, composition, inputProps, thumb);
    return thumb.file;
  });
}

/**
 * Renders one composition to an mp4 (H.264, the format every app accepts).
 * With `thumb`, also saves a JPEG cover frame from the same bundle.
 */
export async function render(
  id: string,
  out: string,
  inputProps: Record<string, unknown> = {},
  publicDir?: string,
  thumb?: Thumb,
  crf = 18,
) {
  return withBundle(publicDir, async (serveUrl) => {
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
    if (thumb) await drawThumb(serveUrl, composition, inputProps, thumb);
    return out;
  });
}

/** One still of a page-like composition (the life shot sheet, #755) as a JPEG. */
export async function page(
  id: string,
  output: string,
  inputProps: Record<string, unknown>,
  publicDir: string,
) {
  return withBundle(publicDir, async (serveUrl) => {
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
  });
}

/** Still frames at the given seconds, to look at a reel without watching it. */
export async function stills(
  id: string,
  dir: string,
  seconds: number[],
  inputProps: Record<string, unknown> = {},
  publicDir?: string,
) {
  return withBundle(publicDir, async (serveUrl) => {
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
  });
}
