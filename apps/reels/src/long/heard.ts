// What the narrator really said (#926). Nobody listens to a video before it goes up, but YouTube
// does: its automatic captions are a transcript of the voice, to hold against the script.

export interface Cue {
  start: number;
  text: string;
}
export interface Spot {
  /** Seconds into the video. */
  at: number;
  wrote: string;
  heard: string;
  /** The script around it, the spot in brackets. */
  around: string;
}

export function parseSrt(srt: string): Cue[] {
  return srt
    .replace(/\r/g, '')
    .split(/\n{2,}/)
    .flatMap((block) => {
      const m = /(\d+):(\d+):(\d+)[,.](\d+) --> .*\n([\s\S]+)/.exec(block);
      if (!m) return [];
      const [h, min, s, ms] = m.slice(1, 5).map(Number) as [number, number, number, number];
      return [
        { start: h * 3600 + min * 60 + s + ms / 1000, text: m[5]!.replace(/\s+/g, ' ').trim() },
      ];
    });
}

const UNITS: [string, string][] = [
  ['킬로미터', 'km'],
  ['센티미터', 'cm'],
  ['밀리미터', 'mm'],
  ['킬로그램', 'kg'],
  ['미터', 'm'],
  ['퍼센트', ''],
];

/** Letters and digits only, with numbers and units written the way the captions write them. */
function plain(text: string): string[] {
  let s = text
    .normalize('NFC')
    .replace(/(\d),(?=\d{3})/g, '$1')
    .replace(/(\d+)만(?:\s*(\d)천)?/g, (_, man: string, chun?: string) =>
      String(Number(man) * 10_000 + Number(chun ?? 0) * 1000),
    )
    .replace(/(\d)천/g, '$1000');
  for (const [word, sign] of UNITS) s = s.replace(new RegExp(`(\\d)\\s*${word}`, 'g'), `$1${sign}`);
  return [...s].filter((c) => /[\p{L}\p{N}]/u.test(c));
}

/** Letters in common from i and j on, as one flat (n+1)×(m+1) table: a whole video is 16M cells. */
function commonFrom(a: string[], b: string[]): { at: (i: number, j: number) => number } {
  const w = b.length + 1;
  const t = new Uint16Array((a.length + 1) * w);
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      t[i * w + j] =
        a[i] === b[j]
          ? t[(i + 1) * w + j + 1]! + 1
          : Math.max(t[(i + 1) * w + j]!, t[i * w + j + 1]!);
  return { at: (i, j) => t[i * w + j]! };
}

const ONES = ['', '하나 한', '둘 두', '셋 세', '넷 네', '다섯', '여섯', '일곱', '여덟', '아홉'];
const TENS = ['', '열', '스물 스무', '서른', '마흔', '쉰'];
/** Numbers the script spells out and the captions write in digits: "스물일곱" → 27. */
const SPELLED = new Map<string, string>([
  ['이십', '20'],
  ['삼십', '30'],
  ['사', '4'],
  ['백', '100'],
  ['백만', '1000000'],
  ['천', '1000'],
  ...TENS.flatMap((tens, t) =>
    ONES.flatMap((ones, o) =>
      tens.split(' ').flatMap((x) => ones.split(' ').map((y) => [x + y, String(t * 10 + o)])),
    ),
  ).filter((e): e is [string, string] => e[0] !== ''),
]);

/** Sounds that may differ before a spot is worth a listen: 떼/때, 닫히/다치 are the captions' spelling. */
const SAME_SOUND = 2;

function soundsSame(wrote: string, heard: string): boolean {
  if (SPELLED.get(wrote) === heard) return true;
  const digits = (s: string) => s.replace(/\D/g, '');
  if (digits(wrote) !== digits(heard)) return false;
  const [a, b] = [[...wrote.normalize('NFD')], [...heard.normalize('NFD')]];
  return Math.max(a.length, b.length) - commonFrom(a, b).at(0, 0) <= SAME_SOUND;
}

/** This many letters in a row must agree before a difference is over. */
const AGREE = 3;
const AROUND = 5;

/** Where the captions heard something else than `lines` (what the narrator read, in order). */
export function compareHeard(lines: string[], cues: Cue[]): { share: number; spots: Spot[] } {
  const a = plain(lines.join(' '));
  const heard = cues.flatMap((c) => plain(c.text).map((letter) => ({ letter, at: c.start })));
  const b = heard.map((h) => h.letter);
  const common = commonFrom(a, b);

  const diffs: { a0: number; a1: number; b0: number; b1: number }[] = [];
  let [i, j, agreed] = [0, 0, AGREE];
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i++;
      j++;
      agreed++;
      continue;
    }
    if (agreed >= AGREE) diffs.push({ a0: i, a1: i, b0: j, b1: j });
    agreed = 0;
    if (j >= b.length || (i < a.length && common.at(i + 1, j) >= common.at(i, j + 1))) i++;
    else j++;
    Object.assign(diffs.at(-1)!, { a1: i, b1: j });
  }

  const spots = diffs.flatMap(({ a0, a1, b0, b1 }) => {
    const [wrote, said] = [a.slice(a0, a1).join(''), b.slice(b0, b1).join('')];
    if (soundsSame(wrote, said)) return [];
    const before = a.slice(Math.max(0, a0 - AROUND), a0).join('');
    const after = a.slice(a1, a1 + AROUND).join('');
    return [
      {
        at: (heard[b0] ?? heard.at(-1))?.at ?? 0,
        wrote,
        heard: said,
        around: `${before}[${wrote}]${after}`,
      },
    ];
  });
  return { share: a.length ? common.at(0, 0) / a.length : 0, spots };
}
