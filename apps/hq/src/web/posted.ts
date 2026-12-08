import { useEffect, useState } from 'react';
import { PLATFORMS, type Platform } from '../shared/reels.ts';

/**
 * Which apps each reel was shared to from this phone (#338), so a busy morning never asks
 * "did I already put this on TikTok?". Local only: it records taps on our share buttons,
 * not what the apps actually published.
 */
const KEY = 'mingdom.reels.posted';
const KEEP = 60;
export const POSTED_EVENT = 'mingdom:reels-posted';

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function readAll(store: Store): Record<string, Platform[]> {
  try {
    const x: unknown = JSON.parse(store.getItem(KEY) ?? '{}');
    if (typeof x !== 'object' || x === null || Array.isArray(x)) return {};
    const out: Record<string, Platform[]> = {};
    for (const [tag, list] of Object.entries(x)) {
      if (Array.isArray(list)) out[tag] = PLATFORMS.filter((p) => (list as unknown[]).includes(p));
    }
    return out;
  } catch {
    return {};
  }
}

export const readPosted = (tag: string, store: Store = localStorage): Platform[] =>
  readAll(store)[tag] ?? [];

export function markPosted(tag: string, platform: Platform, store: Store = localStorage): void {
  const all = readAll(store);
  const mine = new Set([...(all[tag] ?? []), platform]);
  delete all[tag]; // re-insert last so the newest reels are kept
  all[tag] = PLATFORMS.filter((p) => mine.has(p));
  const tags = Object.keys(all);
  for (const old of tags.slice(0, Math.max(0, tags.length - KEEP))) delete all[old];
  try {
    store.setItem(KEY, JSON.stringify(all));
  } catch {
    // Storage full or blocked: the ✓ is a nicety, posting still worked.
  }
}

/** The apps a reel went to, kept fresh when any share button on the page records one. */
export function usePosted(tag: string): Platform[] {
  const [list, setList] = useState<Platform[]>(() => readPosted(tag));
  useEffect(() => {
    const fresh = () => setList(readPosted(tag));
    fresh();
    window.addEventListener(POSTED_EVENT, fresh);
    return () => window.removeEventListener(POSTED_EVENT, fresh);
  }, [tag]);
  return list;
}

/** Records a share and tells every usePosted on the page. */
export function notePosted(tag: string, platform: Platform): void {
  markPosted(tag, platform);
  window.dispatchEvent(new Event(POSTED_EVENT));
}
