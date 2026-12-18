/**
 * Draws the panels of a toon reel (#545) with FLUX.2 [klein] on Cloudflare Workers AI.
 * Free plan: 10,000 neurons, which come back about 24 hours after use (measured #617, not at
 * 09:00 KST). One 768px panel with references ≈ 1,200~1,400 neurons: one toon reel a day.
 * Auth: REELS_ART_KEY → our art Worker (src/worker/art.ts, used in CI); else CLOUDFLARE_API_TOKEN
 * with Workers AI permission, else the local `wrangler login`.
 */
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Photos } from '../photos.ts';
import type { Script } from '../script.ts';
import { artPrompt, castFile, TOON_CREDIT } from '../toon.ts';

export const MODEL = '@cf/black-forest-labs/flux-2-klein-9b';
const ACCOUNT = '03a1b538f8268e25e144280a63edb4d2';
const SIZE = '768';
export const ART_URL = 'https://mingdom-reels-art.supersfel.workers.dev/';
/** Runs that see this switch the topic to story (reels-cloud, reels-daily). */
export const QUOTA_MESSAGE =
  '무료 그림 한도(10,000 뉴런)를 다 썼어요. 쓴 지 약 24시간 뒤에 다시 채워져요. 이번 주제는 썰(story)로 바꿔 주세요';
/**
 * How many panels this run actually drew (#627), written after every panel so it survives a failure.
 * Only a run that drew at least one panel spent neurons, so only then does the workflow tag a try.
 */
export const TOON_DRAWN_FILE = 'toon-drawn.txt';
export const CAST_DIR = fileURLToPath(new URL('../../assets/cast/', import.meta.url));

async function token(): Promise<string> {
  if (process.env.CLOUDFLARE_API_TOKEN) return process.env.CLOUDFLARE_API_TOKEN;
  const base = process.env.APPDATA ?? join(homedir(), '.config');
  for (const p of [
    join(base, 'xdg.config/.wrangler/config/default.toml'),
    join(homedir(), '.wrangler/config/default.toml'),
  ]) {
    if (!existsSync(p)) continue;
    const m = (await readFile(p, 'utf8')).match(/oauth_token\s*=\s*"([^"]+)"/);
    if (m) return m[1]!;
  }
  throw new Error('그림 모델 인증이 없어요: CLOUDFLARE_API_TOKEN 또는 wrangler login');
}

/** One panel, with the characters' reference pictures. Returns JPEG bytes. */
export async function drawPanel(prompt: string, refs: string[]): Promise<Buffer> {
  const fd = new FormData();
  fd.append('prompt', prompt);
  fd.append('width', SIZE);
  fd.append('height', SIZE);
  for (const [i, r] of refs.entries())
    fd.append(
      `input_image_${i}`,
      new Blob([await readFile(r)], { type: 'image/jpeg' }),
      `${i}.jpg`,
    );
  // In GitHub Actions: our art Worker (its AI binding needs no token permission). Locally: wrangler login.
  const key = process.env.REELS_ART_KEY;
  const res = key
    ? await fetch(ART_URL, { method: 'POST', headers: { 'x-art-key': key }, body: fd })
    : await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID ?? ACCOUNT}/ai/run/${MODEL}`,
        { method: 'POST', headers: { Authorization: `Bearer ${await token()}` }, body: fd },
      );
  const body = (await res.json().catch(() => ({}))) as {
    result?: { image?: string };
    errors?: { code?: number; message?: string }[];
  };
  const img = body.result?.image;
  if (res.ok && img) return Buffer.from(img, 'base64');
  const msg = body.errors?.map((e) => e.message).join(' ') ?? res.statusText;
  if (body.errors?.some((e) => e.code === 4006)) throw new Error(QUOTA_MESSAGE);
  throw new Error(`그림 생성 실패 (${res.status}): ${msg.slice(0, 200)}`);
}

/**
 * Every panel of the script into `dir` (toon-0.jpg …), plus the cast's own pictures for the vote
 * (cast-<id>.jpg). The hook shows the first panel.
 */
export async function drawToon(script: Script, dir: string): Promise<Photos> {
  const photos: Photos = {};
  const cast = new Set(script.lines.flatMap((l) => l.art?.cast ?? []));
  for (const id of cast) {
    const ref = join(CAST_DIR, castFile(id));
    if (!existsSync(ref)) throw new Error(`캐릭터 기준 그림이 없어요: assets/cast/${castFile(id)}`);
    await copyFile(ref, join(dir, castFile(id)));
  }
  let drawn = 0;
  for (const [i, line] of script.lines.entries()) {
    const art = line.art;
    if (!art) continue;
    const file = `toon-${i}.jpg`;
    const refs = art.cast.map((id) => join(CAST_DIR, castFile(id)));
    await writeFile(join(dir, file), await drawPanel(artPrompt(art), refs));
    await writeFile(join(dir, TOON_DRAWN_FILE), String(++drawn));
    photos[`line${i}`] = { file, credit: TOON_CREDIT, kind: 'toon' };
  }
  if (photos.line0) photos.hook = photos.line0;
  return photos;
}
