import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Photos } from './photos.ts';
import { checkScript, SAMPLES, type Script } from './script.ts';
import {
  EARLY,
  earlyPunch,
  frameOf,
  glue,
  lifeShots,
  OPENING,
  openingPush,
  promiseOf,
  pushOf,
  revealCut,
  scheduleShots,
  sheetShots,
  shotPhoto,
  TITLE,
  titleSize,
} from './shots.ts';

const life: Script = {
  ...SAMPLES.life,
  who: '로제타 홀 (1865~1951)',
  hook: { ...SAMPLES.life.hook, photo: 'File:R.jpg', focus: '50% 0%' },
  lines: [
    { say: 'a', photo: 'File:Husband.jpg' },
    { say: 'b', focus: '50% 20%', zoom: 2 },
    { say: 'c', photo: 'File:Husband2.jpg', who: '남편 윌리엄 홀' },
    { say: 'd', zoom: 1.5 },
    { say: 'e', photo: 'File:R.jpg' },
    { say: 'f', photo: 'File:R.jpg', who: '' },
  ],
};
const shot = (key: string) => lifeShots(life).find((s) => s.key === key)!;

describe('whose name is on the photo (#755)', () => {
  it('is on the opening photo and wherever that same photo returns', () => {
    expect(shot('hook').who).toBe('로제타 홀 (1865~1951)');
    expect(shot('line4').who).toBe('로제타 홀 (1865~1951)');
  });
  it('never lands on someone else; another name can be given and stays with the photo', () => {
    expect(shot('line0').who).toBe('');
    expect(shot('line1').who).toBe('');
    expect(shot('line2').who).toBe('남편 윌리엄 홀');
    expect(shot('line3').who).toBe('남편 윌리엄 홀');
    expect(shot('line5').who).toBe('');
  });
  it('can open on a thing instead of a face, labelled as what it is (#937)', () => {
    const grave: Script = {
      ...life,
      hook: { ...life.hook, photo: 'File:Grave.jpg', who: '1957년의 묘' },
      lines: [
        { say: 'a', photo: 'File:R.jpg' },
        { say: 'b', photo: 'File:Grave.jpg' },
      ],
    };
    const who = lifeShots(grave).map((s) => [s.key, s.who]);
    expect(Object.fromEntries(who)).toMatchObject({
      hook: '1957년의 묘',
      line0: '',
      line1: '1957년의 묘',
      outro: '1957년의 묘',
    });
  });
  it('covers every beat: the last shot stays for the take, the question returns to the opening', () => {
    expect(lifeShots(life).map((s) => s.key)).toEqual([
      'hook',
      ...life.lines.map((_, i) => `line${i}`),
      'take',
      'outro',
    ]);
    const { key: _k, ...last } = shot('line5');
    expect(shot('take')).toMatchObject(last);
    expect(shot('outro')).toEqual({ ...shot('hook'), key: 'outro', since: 'outro' });
  });
  it('finds the opening photo again for the closing question', () => {
    const p = (file: string) => ({ file, credit: '' });
    const photos: Photos = { hook: p('face.jpg'), line1: p('port.jpg') };
    const order = ['hook', 'line0', 'line1', 'take', 'outro'];
    expect(order.map((k) => shotPhoto(photos, order, k)?.file)).toEqual([
      'face.jpg',
      'face.jpg',
      'port.jpg',
      'port.jpg',
      'face.jpg',
    ]);
  });
  it('has no take beat without a take', () => {
    const { take: _t, ...bare } = life;
    expect(lifeShots(bare).map((s) => s.key)).not.toContain('take');
  });
  it('checks a name given for a line', () => {
    const bad = { ...SAMPLES.life, lines: SAMPLES.life.lines.map((l) => ({ ...l, who: 3 })) };
    expect(checkScript(bad).join()).toMatch(/이름표/);
  });
});

describe('framing (#755)', () => {
  const photo = (ratio?: number): Photos[string] => ({
    file: 'a.jpg',
    credit: '',
    ...(ratio ? { ratio } : {}),
  });
  it('shows an upright photo whole unless the script frames it', () => {
    expect(frameOf(shot('line0'), photo(0.7)).whole).toBe(true);
    expect(frameOf(shot('line1'), photo(0.7)).whole).toBe(false);
    expect(frameOf(shot('hook'), photo(0.7)).whole).toBe(false);
  });
  it('fills the frame with a wide photo', () => {
    expect(frameOf(shot('line0'), photo(1.4)).whole).toBe(false);
    expect(frameOf(shot('line0'), photo()).whole).toBe(false);
  });
});

describe('title breaks (#753)', () => {
  it('keeps 못·안 with the word they deny', () => {
    expect(glue('간수가 평생 못 잊은 사형수')).toBe('간수가 평생 못\u00a0잊은 사형수');
    expect(glue('안 돌아온 배')).toBe('안\u00a0돌아온 배');
    expect(glue('치안 담당 김안 선생')).toBe('치안 담당 김안 선생');
  });
});

describe('opening (the first seconds stood still over an empty lower third)', () => {
  it('starts as framed, keeps moving, and jumps closer once', () => {
    expect(openingPush(0)).toBe(0);
    const at = [0.4, 0.8, 1.2, 1.6, 2, 2.6, 3.2].map(openingPush);
    at.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(at[i]!));
    expect(openingPush(OPENING.jump + 0.2) - openingPush(OPENING.jump)).toBeGreaterThan(0.1);
  });
  it('never crops past the face, however long the title is read', () => {
    expect(openingPush(20)).toBeLessThanOrEqual(OPENING.max);
  });
  it('promises what the title says after its comma', () => {
    expect(promiseOf('바다를 떠난 선장, 51년 뒤 온 사람들')).toBe('51년 뒤 온 사람들');
    expect(promiseOf('1,400명을 구한 선장, 그 뒤, 온 사람들')).toBe('온 사람들');
    expect(promiseOf('쉼표 없는 제목')).toBe('');
    expect(promiseOf('쉼표로 끝나는 제목, ')).toBe('');
  });
});

describe('the first 15 seconds, where viewers left (#877)', () => {
  it('moves closer once more half way through a long line', () => {
    const line = { start: 4, end: 8 };
    expect(earlyPunch(line, 5.9)).toBe(0);
    expect(earlyPunch(line, 6.4)).toBeCloseTo(EARLY.by);
    expect(earlyPunch(line, 7.9)).toBeCloseTo(EARLY.by);
  });
  it('leaves short lines and the calm later part alone', () => {
    expect(earlyPunch({ start: 4, end: 6 }, 5.9)).toBe(0);
    expect(earlyPunch({ start: 15, end: 20 }, 19)).toBe(0);
  });
});

describe('captions that arrive as they are spoken (#877)', () => {
  const text = '한글 편지 한 통 때문에 갇힙니다';
  const shown = (p: number, mark = '') => text.slice(0, revealCut(text, mark, p));
  it('shows the first word at once and everything by the end', () => {
    expect(shown(0)).toBe('한글 ');
    expect(shown(0.4)).toBe('한글 편지 한 ');
    expect(shown(1)).toBe(text);
    expect(shown(3)).toBe(text);
  });
  it('never shows half of the highlight', () => {
    expect(shown(0, '한글 편지')).toBe('한글 편지 ');
    const from = text.indexOf('편지 한 통');
    for (let p = 0; p <= 1; p += 0.05) {
      const cut = revealCut(text, '편지 한 통', p);
      expect(cut <= from || cut >= from + '편지 한 통'.length).toBe(true);
    }
  });
  it('handles one word and no text', () => {
    expect(revealCut('윤동주', '', 0)).toBe(3);
    expect(revealCut('', '', 0)).toBe(0);
  });
});

describe('more than one picture in a line (#940)', () => {
  const cut: Script = {
    ...life,
    lines: [
      { say: 'a', photo: 'File:A.jpg', cuts: [{ photo: 'File:B.jpg', who: '포탄' }, { zoom: 2 }] },
      { say: 'b' },
      { say: 'c', photo: 'File:C.jpg' },
    ],
  };
  const clips = [
    { key: 'hook', start: 0, end: 2 },
    { key: 'line0', start: 2, end: 5 },
    { key: 'line1', start: 5.1, end: 7 },
    { key: 'line2', start: 7.1, end: 9 },
    { key: 'take', start: 9.1, end: 10 },
    { key: 'outro', start: 10.1, end: 11 },
  ];
  it('adds a shot per cut, each with its own photo, framing and name', () => {
    const shots = lifeShots(cut);
    expect(shots.map((s) => s.key).join(' ')).toBe(
      'hook line0 line0.1 line0.2 line1 line2 take outro',
    );
    expect(shots[2]).toMatchObject({ photo: 'File:B.jpg', who: '포탄', zoom: undefined });
    expect(shots[3]).toMatchObject({ photo: 'File:B.jpg', who: '포탄', zoom: 2 });
    // The next line without a picture of its own keeps the last cut.
    expect(shots[4]).toMatchObject({ photo: 'File:B.jpg', since: 'line0.2', zoom: 2 });
  });
  it('shares the line evenly', () => {
    const at = scheduleShots(lifeShots(cut), clips);
    expect(at.slice(1, 4).map((s) => [s.start, s.end])).toEqual([
      [2, 3],
      [3, 4],
      [4, 5],
    ]);
  });
  it('starts the slow push of a kept picture where that picture came in', () => {
    const at = scheduleShots(lifeShots(cut), clips);
    expect(at.find((s) => s.key === 'line1')!.from).toBe(4);
    expect(at.find((s) => s.key === 'line2')!.from).toBe(7.1);
  });
  it('leaves scripts without cuts as they were', () => {
    const plain = { ...cut, lines: cut.lines.map(({ cuts: _c, ...l }) => l) };
    expect(scheduleShots(lifeShots(plain), clips).map((s) => [s.key, s.start, s.end])).toEqual(
      clips.map((c) => [c.key, c.start, c.end]),
    );
  });
  it('checks cuts like any other picture', () => {
    const withCuts = (cuts: unknown) =>
      checkScript({
        ...SAMPLES.life,
        lines: SAMPLES.life.lines.map((l, i) => (i === 1 ? { ...l, cuts } : l)),
      }).join();
    expect(withCuts([{ zoom: 2 }])).toBe('');
    expect(withCuts([{ photo: 'http://x/a.jpg' }])).toMatch(/File:/);
    expect(withCuts([{ zoom: 9 }])).toMatch(/zoom/);
    expect(withCuts([{ who: '이름만' }])).toMatch(/cuts/);
    expect(withCuts([{ zoom: 1 }, { zoom: 2 }, { zoom: 3 }])).toMatch(/cuts/);
    expect(withCuts('x')).toMatch(/cuts/);
  });
});

describe('titleSize (#1056: the third line of a title went under the photo)', () => {
  const width = 960;
  const all = readdirSync(join(import.meta.dirname, '../stock'))
    .filter((f) => f.endsWith('.json'))
    .map(
      (f) => JSON.parse(readFileSync(join(import.meta.dirname, '../stock', f), 'utf8')) as Script,
    )
    .filter((s) => s.format === 'life');
  it('shrinks a title whose highlight cannot break, until two lines hold it', () => {
    const size = titleSize('4할 타자가 불붙은 전투기에서 뛰어나왔다', '불붙은 전투기', width);
    expect(size).toBeLessThan(90);
    expect(size).toBeGreaterThanOrEqual(70);
  });
  it('leaves a title that fits at full size', () => {
    expect(titleSize('간수가 평생 못 잊은 사형수', '평생', width)).toBe(TITLE.size);
  });
  it('shrinks one long unbroken highlight to the width', () => {
    const size = titleSize('가나다라마바사아자차카타파하', '가나다라마바사아자차카타파하', width);
    expect(size * 14 * 0.88).toBeLessThanOrEqual(width);
  });
  it('keeps every stocked title readable', () => {
    expect(all.length).toBeGreaterThan(10);
    for (const s of all)
      expect(titleSize(s.hook.text, s.hook.highlight, width), s.title).toBeGreaterThanOrEqual(70);
  });
});

describe('how close a picture gets (#1069)', () => {
  const clips = lifeShots(life)
    .filter((s) => !s.key.includes('.'))
    .map((s, i) => ({ key: s.key, start: i * 4, end: i * 4 + 4 }));
  const timed = scheduleShots(lifeShots(life), clips);
  const at = (key: string) => timed.find((s) => s.key === key)!;

  it('follows the opening move on the first photo', () => {
    expect(pushOf(at('hook'), 0)).toEqual({ push: 0, punch: 0 });
    expect(pushOf(at('hook'), 1.5)).toEqual({ push: openingPush(1.5), punch: 0 });
  });
  it('adds the early punch to a line, and never counts back before its picture came in', () => {
    expect(pushOf(at('line0'), 7.9).punch).toBeCloseTo(EARLY.by);
    expect(pushOf(at('line0'), 3)).toEqual(pushOf(at('line0'), 4));
  });
  it('shows the sheet every shot at its closest, and the opening at frame 0 as well', () => {
    const sheet = sheetShots(life, clips);
    expect(sheet.map((s) => s.shot.key)).toEqual(['hook', ...timed.map((s) => s.key)]);
    expect(sheet[0]).toMatchObject({ push: 0, punch: 0 });
    expect(sheet[1]!.push).toBeCloseTo(openingPush(4));
    expect(sheet[2]).toMatchObject(pushOf(at('line0'), 8));
  });
});
