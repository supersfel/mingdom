import { describe, expect, it, vi } from 'vitest';
import worker, { sameKey } from './art.ts';

const form = () => {
  const fd = new FormData();
  fd.append('prompt', 'a strawberry');
  return new Request('https://art.example/', {
    method: 'POST',
    body: fd,
    headers: { 'x-art-key': 'k'.repeat(32) },
  });
};

describe('art worker (#545)', () => {
  it('only the shared key gets in', () => {
    expect(sameKey('k'.repeat(32), 'k'.repeat(32))).toBe(true);
    expect(sameKey('k'.repeat(31) + 'x', 'k'.repeat(32))).toBe(false);
    expect(sameKey(null, 'k')).toBe(false);
    expect(sameKey('k', undefined)).toBe(false);
  });

  it('refuses without the key and passes the form to the model with it', async () => {
    const run = vi.fn(async () => ({ image: 'AAAA' }));
    const bad = await worker.fetch(new Request('https://art.example/', { method: 'POST' }), {
      AI: { run },
      ART_KEY: 'k'.repeat(32),
    });
    expect(bad.status).toBe(401);
    expect(run).not.toHaveBeenCalled();
    const ok = await worker.fetch(form(), { AI: { run }, ART_KEY: 'k'.repeat(32) });
    expect(ok.status).toBe(200);
    expect(await ok.json()).toEqual({ result: { image: 'AAAA' } });
    expect(run).toHaveBeenCalledWith(
      '@cf/black-forest-labs/flux-2-klein-9b',
      expect.objectContaining({ multipart: expect.anything() }),
    );
  });

  it('keeps the daily-quota code so the reel can say so', async () => {
    const run = vi.fn(async () => {
      throw new Error('AiError: you have used up your daily free allocation of 10,000 neurons');
    });
    const res = await worker.fetch(form(), { AI: { run }, ART_KEY: 'k'.repeat(32) });
    expect(res.status).toBe(502);
    expect(((await res.json()) as { errors: { code: number }[] }).errors[0]!.code).toBe(4006);
  });
});
