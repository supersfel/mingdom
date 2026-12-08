import { describe, expect, it, vi } from 'vitest';
import { shareVideo, type ShareDeps } from './share.ts';

const file = () => new Blob(['mp4'], { type: 'video/mp4' });

function deps(over: Partial<ShareDeps> = {}): ShareDeps & { saved: string[] } {
  const saved: string[] = [];
  return {
    copy: vi.fn(async () => {}),
    load: vi.fn(async () => file()),
    canShare: () => true,
    share: vi.fn(async () => {}),
    save: (url: string) => saved.push(url),
    cache: new Map(),
    saved,
    ...over,
  };
}

const reel = { tag: 'reels/20261208-1606-story', text: '층간소음 #shorts' };

describe('shareVideo (#319: one tap to the app)', () => {
  it('copies the text first, then hands the video file to the share sheet', async () => {
    const d = deps();
    expect(await shareVideo(reel, d)).toBe('shared');
    expect(d.copy).toHaveBeenCalledWith('층간소음 #shorts');
    expect(d.load).toHaveBeenCalledWith('/api/reels/video?tag=reels%2F20261208-1606-story');
    const sent = (d.share as ReturnType<typeof vi.fn>).mock.calls[0]![0] as { files: File[] };
    expect(sent.files[0]!.name).toBe('reels-20261208-1606-story.mp4');
    expect(sent.files[0]!.type).toBe('video/mp4');
  });

  it('downloads the video once and reuses it for the next app', async () => {
    const d = deps();
    await shareVideo(reel, d);
    await shareVideo({ ...reel, text: '인스타용' }, d);
    expect(d.load).toHaveBeenCalledTimes(1);
    expect(d.share).toHaveBeenCalledTimes(2);
  });

  it('saves the video when this device cannot share files (PC)', async () => {
    const d = deps({ canShare: () => false });
    expect(await shareVideo(reel, d)).toBe('saved');
    expect(d.saved).toEqual(['/api/reels/video?tag=reels%2F20261208-1606-story']);
    expect(d.load).not.toHaveBeenCalled();
  });

  it('asks for one more tap when the download outlived the tap (browser blocks late shares)', async () => {
    const late = Object.assign(new Error('late'), { name: 'NotAllowedError' });
    const d = deps({ share: vi.fn(async () => Promise.reject(late)) });
    expect(await shareVideo(reel, d)).toBe('again');
    expect(d.cache.size).toBe(1);
  });

  it('treats closing the share sheet as a quiet cancel', async () => {
    const abort = Object.assign(new Error('x'), { name: 'AbortError' });
    const d = deps({ share: vi.fn(async () => Promise.reject(abort)) });
    expect(await shareVideo(reel, d)).toBe('cancelled');
  });

  it('reports a failed download', async () => {
    const d = deps({ load: vi.fn(async () => Promise.reject(new Error('502'))) });
    expect(await shareVideo(reel, d)).toBe('failed');
  });
});

describe('shareVideo memory (#319)', () => {
  it('keeps at most three videos in memory', async () => {
    const d = deps();
    for (const n of [1, 2, 3, 4])
      await shareVideo({ tag: `reels/20261208-000${n}-card`, text: '' }, d);
    expect([...d.cache.keys()]).toEqual([
      'reels/20261208-0002-card',
      'reels/20261208-0003-card',
      'reels/20261208-0004-card',
    ]);
  });
});
