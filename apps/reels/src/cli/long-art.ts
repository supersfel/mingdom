/**
 * AI scenes for long-form (#780): the popular knowledge channels draw their story instead of
 * showing stock photos. FLUX.2 klein 4B draws 16:9 at 1024×576 (4 output tiles ≈ 104 neurons, so
 * ~90 a day on the free 10,000). Every scene is kept under ~/.mingdom/long-art by its prompt, so a
 * render stopped by the daily limit picks up where it left off on the next autopilot round.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { QUOTA_MESSAGE, token } from './toon-art.ts';

export const SCENE_MODEL = '@cf/black-forest-labs/flux-2-klein-4b';
const ACCOUNT = '03a1b538f8268e25e144280a63edb4d2';
export const SCENE_WIDTH = 1024;
export const SCENE_HEIGHT = 576;
export const SCENE_RATIO = SCENE_WIDTH / SCENE_HEIGHT;
export const AI_CREDIT = 'AI 그림';
export const DEFAULT_STYLE =
  'Cinematic digital painting, rich warm colors, soft volumetric light, detailed, documentary storytelling';
const DIR = join(homedir(), '.mingdom', 'long-art');

export const sceneName = (prompt: string) =>
  `${createHash('sha256').update(prompt).digest('hex').slice(0, 16)}.jpg`;

export async function drawScene(prompt: string): Promise<Buffer> {
  const fd = new FormData();
  fd.append('prompt', prompt);
  fd.append('width', String(SCENE_WIDTH));
  fd.append('height', String(SCENE_HEIGHT));
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID ?? ACCOUNT}/ai/run/${SCENE_MODEL}`,
    { method: 'POST', headers: { Authorization: `Bearer ${await token()}` }, body: fd },
  );
  const body = (await res.json().catch(() => ({}))) as {
    result?: { image?: string };
    errors?: { code?: number; message?: string }[];
  };
  if (res.ok && body.result?.image) return Buffer.from(body.result.image, 'base64');
  if (body.errors?.some((e) => e.code === 4006)) throw new Error(QUOTA_MESSAGE);
  const msg = body.errors?.map((e) => e.message).join(' ') ?? res.statusText;
  throw new Error(`장면 그림 실패 (${res.status}): ${msg.slice(0, 200)}`);
}

/** The scene's file, drawn now only if it was not drawn before. */
export async function sceneImage(
  prompt: string,
  { dir = DIR, draw = drawScene }: { dir?: string; draw?: (p: string) => Promise<Buffer> } = {},
): Promise<string> {
  const file = join(dir, sceneName(prompt));
  if (existsSync(file)) return file;
  await mkdir(dir, { recursive: true });
  await writeFile(file, await draw(prompt));
  return file;
}
