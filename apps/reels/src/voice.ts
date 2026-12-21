import { voteFirst, voteSay, type Script } from './script.ts';

/** A spoken word and when it is heard, in seconds from the start of its clip. */
export interface Word {
  text: string;
  start: number;
  end: number;
}

/** The voice service counts time in 100-nanosecond ticks. */
const TICKS = 10_000_000;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

/** Word boundaries from the voice service's metadata.json (anything else is skipped). */
export function parseBoundaries(meta: unknown): Word[] {
  const list = isObj(meta) && Array.isArray(meta.Metadata) ? meta.Metadata : [];
  const words: Word[] = [];
  for (const m of list) {
    if (!isObj(m) || m.Type !== 'WordBoundary' || !isObj(m.Data)) continue;
    const { Offset, Duration, text } = m.Data;
    if (typeof Offset !== 'number' || typeof Duration !== 'number' || !isObj(text)) continue;
    if (typeof text.Text !== 'string') continue;
    words.push({ text: text.Text, start: Offset / TICKS, end: (Offset + Duration) / TICKS });
  }
  return words;
}

/**
 * Big one-or-two-word captions, the way short-form reels do it: add words while the caption stays
 * within `maxChars` letters. Each caption lasts until the next one starts so the screen never blinks empty.
 */
export function captions(words: Word[], maxChars = 8): Word[] {
  const out: Word[] = [];
  for (const w of words) {
    const last = out.at(-1);
    const joined = last ? `${last.text} ${w.text}` : '';
    if (last && joined.replace(/\s/g, '').length <= maxChars && last.text.split(' ').length < 2) {
      last.text = joined;
      last.end = w.end;
    } else out.push({ ...w });
  }
  for (let i = 0; i < out.length - 1; i++) out[i]!.end = out[i + 1]!.start;
  return out;
}

/** Places clips of the given lengths back to back with `gap` seconds of breath between them. */
export function timeline(durations: number[], gap = 0.2): { start: number; end: number }[] {
  let t = 0;
  return durations.map((d) => {
    const seg = { start: round(t), end: round(t + d) };
    t += d + gap;
    return seg;
  });
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** One clip the voice reads, keyed so the renderer can find its timing. */
export interface Segment {
  key: string;
  text: string;
}

/** Everything the voice reads, in the order it is shown. */
export function segmentsOf(s: Script): Segment[] {
  const out: Segment[] = [{ key: 'hook', text: s.hook.text }];
  // The post capture is shown, not read (#558): the hook and the first body line already tell it,
  // and reading a summary between them said the same thing three times in the first 5 seconds.
  s.lines.forEach((l, i) => out.push({ key: `line${i}`, text: l.say }));
  const early = voteFirst(s);
  if (early) out.push({ key: 'vote', text: voteSay(s.vote!) });
  (s.reactions ?? []).forEach((r, i) => out.push({ key: `reaction${i}`, text: r.text }));
  [...(s.items ?? [])]
    .sort((a, b) => a.rank - b.rank)
    .forEach((it) =>
      out.push({ key: `item${it.rank}`, text: `${it.rank}위, ${it.title}. ${it.note}` }),
    );
  if (s.take) out.push({ key: 'take', text: s.take.say });
  if (s.vote && !early) out.push({ key: 'vote', text: voteSay(s.vote) });
  out.push({ key: 'outro', text: s.outro.say });
  return out;
}
