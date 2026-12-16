/**
 * Draws toon panels for the Reels workflow (#545). GitHub Actions' Cloudflare token has no
 * Workers AI permission, but a Worker's own AI binding needs none: this Worker only passes the
 * multipart form (prompt, size, reference pictures) to FLUX.2 and returns its JSON.
 * Guarded by a shared key (secret ART_KEY here, REELS_ART_KEY in the repo). Free plan:
 * 10,000 neurons a day, the same pool as the REST API.
 */
export const ART_MODEL = '@cf/black-forest-labs/flux-2-klein-9b';
/** References are ~150 KB each, at most two per panel. */
export const MAX_BODY = 4 * 1024 * 1024;

interface Env {
  AI: { run: (model: string, input: unknown) => Promise<unknown> };
  ART_KEY?: string;
}

/** Same length and same bytes, without stopping at the first difference. */
export function sameKey(given: string | null, key: string | undefined): boolean {
  if (!given || !key || given.length !== key.length) return false;
  let diff = 0;
  for (let i = 0; i < key.length; i++) diff |= given.charCodeAt(i) ^ key.charCodeAt(i);
  return diff === 0;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (req.method !== 'POST') return json({ errors: [{ message: 'POST only' }] }, 405);
    if (!sameKey(req.headers.get('x-art-key'), env.ART_KEY))
      return json({ errors: [{ message: 'unauthorized' }] }, 401);
    const type = req.headers.get('content-type') ?? '';
    const size = Number(req.headers.get('content-length') ?? 0);
    if (!type.startsWith('multipart/form-data') || size > MAX_BODY)
      return json({ errors: [{ message: 'multipart form under 4 MB' }] }, 400);
    try {
      const result = await env.AI.run(ART_MODEL, {
        multipart: { body: req.body, contentType: type },
      });
      return json({ result });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      // Keep the daily-quota code so the caller can say "오늘 한도를 다 썼어요".
      return json(
        { errors: [{ code: /4006|daily free allocation/.test(message) ? 4006 : 0, message }] },
        502,
      );
    }
  },
};
