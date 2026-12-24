import type { Photo } from './photos.ts';
import type { Script } from './script.ts';

/** What a 실화 인물 reel frames at one beat (#755). */
export interface Shot {
  /** The beat this picture was set at: its slow push-in starts there. */
  since: string;
  key: string;
  photo: string | undefined;
  /** Set by the script; without one the photo is shown as it fits best. */
  focus: string | undefined;
  zoom: number | undefined;
  /** Name on the photo, '' for none. */
  who: string;
}

/**
 * The shot at every beat. The subject's name goes only on the opening photo (and its returns):
 * on 2026-12-24 it sat on her husband and on a street, as if they were her. Any other photo is
 * named by its own line or not at all.
 */
export function lifeShots(script: Script): Shot[] {
  const beats = [
    { key: 'hook', ...script.hook, who: script.who },
    ...script.lines.map((l, i) => ({ ...l, key: `line${i}` })),
  ];
  const out: Shot[] = [];
  for (const b of beats) {
    const last = out.at(-1);
    const changed = b.photo !== undefined || b.focus !== undefined || b.zoom !== undefined;
    const photo = b.photo ?? last?.photo;
    const own = b.photo === undefined ? last?.who : b.photo === script.hook.photo ? script.who : '';
    out.push({
      key: b.key,
      since: changed || !last ? b.key : last.since,
      photo,
      focus: changed ? b.focus : last?.focus,
      zoom: changed ? b.zoom : last?.zoom,
      who: b.who ?? own ?? '',
    });
  }
  return out;
}

/** Narrower than this (width / height), filling the wide frame would cut a head or a chin. */
const UPRIGHT = 0.95;

export interface Frame {
  /** The whole photo inside the frame, over its own blur. */
  whole: boolean;
  focus: string;
  zoom: number;
}

export function frameOf(shot: Shot | undefined, photo: Photo | undefined): Frame {
  const framed = shot?.focus !== undefined || shot?.zoom !== undefined;
  return {
    whole: !framed && photo?.ratio !== undefined && photo.ratio < UPRIGHT,
    focus: shot?.focus ?? '50% 10%',
    zoom: shot?.zoom ?? 1,
  };
}

/** Keeps 못·안 on the same line as the word after it (#753: "평생 못 / 잊은 사형수"). */
export const glue = (text: string) => text.replace(/(^|\s)([못안]) (?=\S)/g, '$1$2\u00a0');
