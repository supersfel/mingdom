import { shotsOf, type LongScript } from './long.ts';

/** How far into a picture's share of its line to look: past the cross-fade. */
const INTO = 0.6;
/** Seconds into a line that reaches a ladder step: its gauge is up with the number counted. */
const GAUGE = 1.5;

/** One second per picture, so every one is looked at before the ten-minute render (#863). */
export function shotTimes(
  s: LongScript,
  clips: { key: string; start: number; end: number }[],
): number[] {
  const by = new Map(clips.map((c) => [c.key, c]));
  const steps = new Set(
    s.chapters.flatMap((c, ci) =>
      c.lines.flatMap((l, li) => (l.step === undefined ? [] : [`c${ci}l${li}`])),
    ),
  );
  return shotsOf(s).map(({ line, part, parts }) => {
    const c = by.get(line);
    if (!c) throw new Error(`음성이 없는 줄이에요: ${line}`);
    const share = (c.end - c.start) / parts;
    const at =
      part === 0 && steps.has(line)
        ? c.start + Math.min(GAUGE, share * INTO)
        : c.start + share * (part + INTO);
    return Math.round(at * 10) / 10;
  });
}
