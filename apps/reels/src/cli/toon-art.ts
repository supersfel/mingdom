/**
 * Draws the panels of a toon reel (#545) with FLUX.2 [klein] on Cloudflare Workers AI.
 * Free plan: 10,000 neurons, which come back about 24 hours after use (measured #617, not at
 * 09:00 KST). One 768px panel with references ≈ 1,200~1,400 neurons: one toon reel a day.
 * Auth: REELS_ART_KEY → our art Worker (src/worker/art.ts, used in CI); else CLOUDFLARE_API_TOKEN
 * with Workers AI permission, else the local `wrangler login`.
 */
import { execFile } from 'node:child_process';
import { copyFile, readFile, rename, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { Photos } from '../photos.ts';
import type { Script } from '../script.ts';
import { artPrompt, castFile, TOON_CREDIT } from '../toon.ts';
import { LIB_TAG, libName, pickPanels } from '../toon-lib.ts';
import { REPO } from './ops-store.ts';

const run = promisify(execFile);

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
/**
 * Written when the art model answered "quota spent" (#669), even on the first panel. Then nothing
 * was spent by this run, but the quota is already empty, so the workflow still tags a try: without
 * it every next run picked toon again and failed the same way (12/20 08:10, 12:09 KST).
 */
export const TOON_QUOTA_FILE = 'toon-quota.txt';
export const CAST_DIR = fileURLToPath(new URL('../../assets/cast/', import.meta.url));

/** Renews the local wrangler login (its OAuth token lasts about an hour). Swappable in tests. */
export const auth = {
  async refresh(): Promise<void> {
    // From the temp folder: inside a worktree npx resolves a broken local path.
    await run('npx', ['-y', 'wrangler@4', 'whoami'], {
      cwd: tmpdir(),
      timeout: 120_000,
      shell: true,
    }).catch(() => {});
  },
};

export async function token(): Promise<string> {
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
  const send = async () =>
    key
      ? fetch(ART_URL, { method: 'POST', headers: { 'x-art-key': key }, body: fd })
      : fetch(
          `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID ?? ACCOUNT}/ai/run/${MODEL}`,
          { method: 'POST', headers: { Authorization: `Bearer ${await token()}` }, body: fd },
        );
  let res = await send();
  if (res.status === 401 && !key) {
    // An expired local login is not a quota problem (#630): renew once and try again.
    await auth.refresh();
    res = await send();
  }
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

/** Where drawn panels are kept for reuse (#633): the `reels-toon-lib` release by default. */
export interface PanelStore {
  list(): Promise<string[]>;
  fetch(name: string, dest: string): Promise<void>;
  save(file: string, name: string): Promise<void>;
}

const gh = (args: string[]) => run('gh', args, { timeout: 120_000, maxBuffer: 16 << 20 });

export const ghPanelStore: PanelStore = {
  async list() {
    try {
      const { stdout } = await gh([
        'api',
        `repos/${REPO}/releases/tags/${LIB_TAG}`,
        '--jq',
        '.assets[].name',
      ]);
      return stdout.split('\n').filter(Boolean);
    } catch {
      return [];
    }
  },
  async fetch(name, dest) {
    const tmp = `${dest}.dl`;
    await gh(['release', 'download', LIB_TAG, '-R', REPO, '-p', name, '-O', tmp, '--clobber']);
    await rename(tmp, dest);
  },
  async save(file, name) {
    const exists = await gh(['release', 'view', LIB_TAG, '-R', REPO]).then(
      () => true,
      () => false,
    );
    if (!exists)
      await gh([
        'release',
        'create',
        LIB_TAG,
        '-R',
        REPO,
        '--prerelease',
        '--title',
        '만화 썰 컷 라이브러리',
        '--notes',
        '만화 썰 컷 그림 모음 (#633). 그림 한도가 없을 때 비슷한 컷을 골라 다시 쓴다.',
      ]);
    const named = join(dirname(file), name);
    await copyFile(file, named);
    await gh(['release', 'upload', LIB_TAG, '-R', REPO, named, '--clobber']);
  },
};

const stampOf = (d: Date) => d.toISOString().replace(/\D/g, '').slice(0, 12);

/**
 * Every panel of the script into `dir` (toon-0.jpg …), plus the cast's own pictures for the vote
 * (cast-<id>.jpg). The hook shows the first panel.
 * Panels are drawn while the free quota lasts (`draw: false` skips drawing); the rest come from the
 * closest stored panels (#633). Only if the library has no panel with those characters does it fail
 * with the quota error. Newly drawn panels are added to the library.
 */
export async function drawToon(
  script: Script,
  dir: string,
  { store = ghPanelStore, draw = true }: { store?: PanelStore; draw?: boolean } = {},
): Promise<Photos> {
  const photos: Photos = {};
  const cast = new Set(script.lines.flatMap((l) => l.art?.cast ?? []));
  for (const id of cast) {
    const ref = join(CAST_DIR, castFile(id));
    if (!existsSync(ref)) throw new Error(`캐릭터 기준 그림이 없어요: assets/cast/${castFile(id)}`);
    await copyFile(ref, join(dir, castFile(id)));
  }
  const panels = script.lines.flatMap((line, i) => (line.art ? [{ i, art: line.art }] : []));
  const stamp = stampOf(new Date());
  const fresh: { file: string; name: string }[] = [];
  const keep = async () => {
    for (const p of fresh)
      await store
        .save(p.file, p.name)
        .catch((e: Error) => console.warn(`컷 보관 실패: ${e.message.slice(0, 160)}`));
  };
  const put = (i: number, file: string) => {
    photos[`line${i}`] = { file, credit: TOON_CREDIT, kind: 'toon' };
  };
  let next = 0;
  let quotaError: Error | null = draw ? null : new Error(QUOTA_MESSAGE);
  for (; draw && next < panels.length; next++) {
    const { i, art } = panels[next]!;
    const file = `toon-${i}.jpg`;
    const refs = art.cast.map((id) => join(CAST_DIR, castFile(id)));
    try {
      await writeFile(join(dir, file), await drawPanel(artPrompt(art), refs));
    } catch (e) {
      if ((e as Error).message !== QUOTA_MESSAGE) {
        await keep();
        throw e;
      }
      quotaError = e as Error;
      await writeFile(join(dir, TOON_QUOTA_FILE), new Date().toISOString());
      break;
    }
    await writeFile(join(dir, TOON_DRAWN_FILE), String(next + 1));
    fresh.push({ file: join(dir, file), name: libName(art, stamp, next) });
    put(i, file);
  }
  if (next < panels.length) {
    const rest = panels.slice(next);
    const picks = pickPanels(
      await store.list(),
      rest.map((p) => p.art),
    );
    if (picks.some((p) => p === null)) {
      await keep();
      throw quotaError ?? new Error(QUOTA_MESSAGE);
    }
    for (const [k, { i }] of rest.entries()) {
      const file = `toon-${i}.jpg`;
      await store.fetch(picks[k]!, join(dir, file));
      put(i, file);
    }
    console.log(`그림 한도로 컷 ${rest.length}장은 라이브러리에서 골랐어요: ${picks.join(', ')}`);
  }
  await keep();
  if (photos.line0) photos.hook = photos.line0;
  return photos;
}
