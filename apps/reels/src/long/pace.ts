/** Slower than this feels slack next to the benchmarks (6.9~7.1), gauges and pauses included (#887). */
export const PACE_FLOOR = 6;

/** Syllables of one group of four digits: 1962 → 천구백육십이, a leading 1 is not read. */
const group = (n: number): number =>
  [...String(n).padStart(4, '0')]
    .map(Number)
    .reduce((c, d, i) => c + (d === 0 ? 0 : i === 3 ? 1 : d === 1 ? 1 : 2), 0);

function numberSyllables(raw: string): number {
  const [whole = '0', part] = raw.replaceAll(',', '').split('.');
  let rest = BigInt(whole);
  let count = rest === 0n ? 1 : 0;
  // 만 is read without its 일, 억 and above keep it.
  for (let unit = 0; rest > 0n; unit++, rest /= 10_000n) {
    const four = Number(rest % 10_000n);
    if (four) count += (unit === 1 && four === 1 ? 0 : group(four)) + (unit ? 1 : 0);
  }
  return count + (part ? 1 + part.length : 0);
}

/** Syllables a voice says for this text, digits counted as they are read. */
export function spokenSyllables(text: string): number {
  let count = 0;
  const words = text.replace(/\d+(?:,\d{3})*(?:\.\d+)?/g, (n) => {
    count += numberSyllables(n);
    return ' ';
  });
  return count + (words.match(/[가-힣]/g)?.length ?? 0);
}

/** One line for the end of a render: how fast it speaks over its whole length. */
export function paceNote(text: string, seconds: number): string {
  const pace = spokenSyllables(text) / seconds;
  const note = `말 속도 ${pace.toFixed(2)}음절/초`;
  return pace < PACE_FLOOR ? `${note} (기준 ${PACE_FLOOR}에 못 미쳐요)` : note;
}
