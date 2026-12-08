import { videoPath } from '../shared/reels.ts';

/**
 * One tap from hq to YouTube / Instagram / TikTok (#319): the post text goes to the clipboard,
 * then the phone's share sheet gets the video file, so the user picks the app and pastes.
 * Posting itself stays the user's tap in that app.
 */
export type ShareResult = 'shared' | 'saved' | 'again' | 'cancelled' | 'failed';

export interface ShareDeps {
  copy: (text: string) => Promise<void>;
  load: (url: string) => Promise<Blob>;
  canShare: (data: { files: File[] }) => boolean;
  share: (data: { files: File[] }) => Promise<void>;
  /** Fallback for devices without file sharing: plain download. */
  save: (url: string) => void;
  /** Videos already downloaded in this visit, by tag. */
  cache: Map<string, File>;
}

const KEEP = 3;
const probe = () => new File([], 'x.mp4', { type: 'video/mp4' });

export async function shareVideo(
  { tag, text }: { tag: string; text: string },
  d: ShareDeps,
): Promise<ShareResult> {
  // Copy while the tap is fresh: clipboard writes need it too.
  await d.copy(text).catch(() => {});
  const url = videoPath(tag);
  if (!d.canShare({ files: [probe()] })) {
    d.save(url);
    return 'saved';
  }
  let file = d.cache.get(tag);
  if (!file) {
    try {
      const blob = await d.load(url);
      file = new File([blob], `${tag.replace('/', '-')}.mp4`, { type: 'video/mp4' });
      d.cache.set(tag, file);
      // ~9 MB each: keep only the last few in memory.
      while (d.cache.size > KEEP) d.cache.delete(d.cache.keys().next().value!);
    } catch {
      return 'failed';
    }
  }
  try {
    await d.share({ files: [file] });
    return 'shared';
  } catch (e) {
    const name = (e as Error).name;
    // The browser only opens the share sheet shortly after a tap; a slow download outlives it.
    if (name === 'NotAllowedError') return 'again';
    if (name === 'AbortError') return 'cancelled';
    return 'failed';
  }
}

const cache = new Map<string, File>();

/** The real browser pieces. */
export function browserShareDeps(): ShareDeps {
  return {
    copy: (text) => navigator.clipboard.writeText(text),
    load: async (url) => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      return res.blob();
    },
    canShare: (data) => typeof navigator.canShare === 'function' && navigator.canShare(data),
    share: (data) => navigator.share(data),
    save: (url) => {
      const a = document.createElement('a');
      a.href = url;
      a.download = 'reel.mp4';
      a.click();
    },
    cache,
  };
}
