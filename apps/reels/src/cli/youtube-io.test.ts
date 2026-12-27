import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { statsFromApi } from '../youtube.ts';
import {
  analyticsReport,
  autoCaptions,
  recentUploads,
  videoStats,
  setThumbnail,
} from './youtube-io.ts';

// YouTube takes at most 50 ids a call; the channel passes that within weeks (#730).
describe('videoStats (#730)', () => {
  it('asks in groups of 50 and joins the answers', async () => {
    const sizes: number[] = [];
    const fetchImpl = vi.fn(async (input: string | URL | Request) => {
      const ids = new URL(String(input)).searchParams.get('id')!.split(',');
      sizes.push(ids.length);
      return Response.json({
        items: ids.map((id) => ({ id, statistics: { viewCount: '7' } })),
      });
    });
    const ids = Array.from({ length: 120 }, (_, i) => `v${i}`);
    const stats = statsFromApi(await videoStats('t', ids, fetchImpl));
    expect(sizes.sort((a, b) => a - b)).toEqual([20, 50, 50]);
    expect(Object.keys(stats)).toHaveLength(120);
    expect(stats.v119?.views).toBe(7);
  });

  it('fails as a whole when one group fails, rather than recording part of it', async () => {
    let n = 0;
    const fetchImpl = vi.fn(async () =>
      ++n === 2 ? new Response('', { status: 500 }) : Response.json({ items: [] }),
    );
    const ids = Array.from({ length: 60 }, (_, i) => `v${i}`);
    await expect(videoStats('t', ids, fetchImpl)).rejects.toThrow('stats failed: 500');
  });
});

describe('analyticsReport', () => {
  const answers = (...statuses: number[]) => {
    let n = 0;
    return vi.fn(async () => Response.json({ rows: [[1]] }, { status: statuses[n++]! }));
  };
  const now = { wait: async () => {} };

  it('asks again when YouTube stumbles', async () => {
    const fetchImpl = answers(500, 503, 200);
    expect(await analyticsReport('t', {}, { ...now, fetchImpl })).toEqual({ rows: [[1]] });
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('gives up after three tries', async () => {
    const fetchImpl = answers(500, 500, 500, 200);
    await expect(analyticsReport('t', {}, { ...now, fetchImpl })).rejects.toThrow(
      'analytics failed: 500',
    );
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('does not repeat a request YouTube refuses', async () => {
    const fetchImpl = answers(400, 200);
    await expect(analyticsReport('t', {}, { ...now, fetchImpl })).rejects.toThrow('400');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe('autoCaptions (#926)', () => {
  const tracks = (...kinds: string[]) =>
    Response.json({
      items: kinds.map((trackKind, i) => ({ id: `c${i}`, snippet: { trackKind } })),
    });

  it("downloads YouTube's own transcript, not captions someone wrote", async () => {
    const fetchImpl = vi.fn(async (input: string | URL | Request) =>
      String(input).includes('/captions/') ? new Response('1\n…') : tracks('standard', 'asr'),
    );
    expect(await autoCaptions('t', 'v1', fetchImpl)).toBe('1\n…');
    expect(String(fetchImpl.mock.calls[1]![0])).toContain('/captions/c1?tfmt=srt');
  });

  it('is null while YouTube has not made it yet', async () => {
    expect(await autoCaptions('t', 'v1', async () => tracks())).toBeNull();
  });

  it('fails loudly when refused', async () => {
    const refused = async () => new Response('', { status: 403 });
    await expect(autoCaptions('t', 'v1', refused)).rejects.toThrow('captions failed: 403');
  });
});

describe('recentUploads (#735)', () => {
  it("lists the newest 50 of my channel's uploads playlist", async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request) =>
      Response.json({ items: [{ a: 1 }] }),
    );
    expect(await recentUploads('t', 'UCabc', fetchImpl)).toEqual([{ a: 1 }]);
    const q = new URL(String(fetchImpl.mock.calls[0]![0])).searchParams;
    expect(q.get('playlistId')).toBe('UUabc');
    expect(q.get('maxResults')).toBe('50');
  });

  it('throws when it cannot tell, so the caller does not upload blindly', async () => {
    const fetchImpl = vi.fn(async () => new Response('', { status: 503 }));
    await expect(recentUploads('t', 'UCabc', fetchImpl)).rejects.toThrow('uploads failed: 503');
  });
});

describe('setThumbnail (#767)', () => {
  it('sends the picture for that video, and says so when YouTube refuses', async () => {
    const jpeg = fileURLToPath(import.meta.url);
    const ok = vi.fn(async (_url: string | URL | Request) => Response.json({}));
    await setThumbnail('t', 'abc', jpeg, ok);
    expect(new URL(String(ok.mock.calls[0]![0])).searchParams.get('videoId')).toBe('abc');
    const no = vi.fn(async () => new Response('', { status: 403 }));
    await expect(setThumbnail('t', 'abc', jpeg, no)).rejects.toThrow('thumbnail failed: 403');
  });
});
