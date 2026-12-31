import { describe, expect, it } from 'vitest';
import { commonsUrl, pickCommons } from './commons.ts';
import { nextFormat } from './recent.ts';
import { caption } from './release.ts';
import { checkScript, estimateSeconds, lengthError, SAMPLES, type Script } from './script.ts';
import { sfxCues } from './sfx.ts';
import { paceOf } from './theme.ts';
import { fakeTrack } from './track.ts';
import { photoQueries } from './photos.ts';
import { seedCommentText } from './youtube.ts';

/** 실화 인물 (#749): one real person, public records, real old photos, up to 60 seconds. */
const life = SAMPLES.life;
const page = (title: string, license: string, extra = {}) => ({
  title,
  imageinfo: [
    {
      thumburl: 'https://upload.wikimedia.org/x/1280px-a.jpg',
      width: 1319,
      height: 1909,
      extmetadata: {
        LicenseShortName: { value: license },
        Artist: { value: '<a href="x">Kim &amp; Co</a>' },
      },
      ...extra,
    },
  ],
});
const reply = (p: unknown) => ({ query: { pages: { 1: p } } });

describe('life script', () => {
  it('needs no vote, comments or community post', () => {
    expect(checkScript(life)).toEqual([]);
    expect(life.vote).toBeUndefined();
    expect(life.reactions).toBeUndefined();
  });
  it('must carry facts from two different sites', () => {
    const { facts, ...none } = life;
    expect(checkScript(none).join()).toMatch(/근거/);
    const one = { ...life, facts: facts!.map((f) => ({ ...f, url: 'https://a.kr/1' })) };
    expect(checkScript(one).join()).toMatch(/서로 다른/);
  });
  it('opens on a real photo and uses at least three', () => {
    const { photo: _, ...hook } = life.hook;
    expect(checkScript({ ...life, hook }).join()).toMatch(/첫 화면/);
    const lines = life.lines.map(({ photo: _p, ...l }) => l);
    expect(checkScript({ ...life, lines }).join()).toMatch(/사진.*3/);
  });
  it('takes a close-up of a photo, within reason', () => {
    const zoom = (z: unknown) =>
      checkScript({ ...life, lines: life.lines.map((l, i) => (i ? l : { ...l, zoom: z })) }).join();
    expect(zoom(2)).toBe('');
    expect(zoom(5)).toMatch(/zoom/);
    expect(zoom('2')).toMatch(/zoom/);
  });
  it('changes the picture or the framing often enough', () => {
    const lines = life.lines.map((l, i) => {
      const { focus: _f, zoom: _z, photo, ...rest } = l;
      return i < 3 && photo ? { ...rest, photo } : rest;
    });
    expect(checkScript({ ...life, lines }).join()).toMatch(/세 줄/);
  });
  it('names who it is about', () => {
    const { who: _, ...anon } = life;
    expect(checkScript(anon).join()).toMatch(/인물/);
  });
  it('checks the label of the opening photo like the others (#937)', () => {
    const open = (who: unknown) => checkScript({ ...life, hook: { ...life.hook, who } }).join();
    expect(open('1957년의 묘')).toBe('');
    expect(open('가'.repeat(31))).toMatch(/이름표/);
    expect(open(3)).toMatch(/이름표/);
  });
  it('asks viewers in the caption without giving the ending away (#937)', () => {
    const told = { ...life, ask: '여러분이라면 뭐라고 쓰시겠어요?' };
    expect(checkScript(told)).toEqual([]);
    expect(seedCommentText(caption(told))).toMatch(/^여러분이라면 뭐라고 쓰시겠어요\?/);
    expect(caption(told)).not.toContain(life.outro.show);
    expect(caption(life)).toContain(life.outro.show);
    for (const ask of ['', 3, '가'.repeat(61)])
      expect(checkScript({ ...life, ask }).join()).toMatch(/질문\(ask\)/);
  });
  it('runs 35 to 60 seconds; the other formats keep their limits', () => {
    expect(lengthError(55, 'life')).toBeNull();
    expect(lengthError(60, 'life', { real: true })).toBeNull();
    expect(lengthError(61, 'life', { real: true })).toMatch(/60초/);
    expect(lengthError(25, 'life')).toMatch(/35/);
    expect(lengthError(29, 'story', { real: true })).not.toBeNull();
    expect(estimateSeconds(life)).toBeGreaterThan(35);
  });
  it('still asks for a vote in the community formats', () => {
    const { vote: _, ...s } = SAMPLES.story;
    expect(checkScript(s as Script).join()).toMatch(/투표/);
  });
});

describe('life pictures', () => {
  it('asks Commons for the exact file, keyed like the voice', () => {
    expect(photoQueries(life)).toEqual([]);
    expect(commonsUrl('File:A b.jpg')).toContain('titles=File%3AA+b.jpg');
  });
  it('takes public domain, CC0 and CC BY, with a plain-text credit', () => {
    for (const l of ['Public domain', 'CC0', 'CC BY 4.0'])
      expect(pickCommons(reply(page('File:A.jpg', l)))?.url).toMatch(/1280px/);
    expect(pickCommons(reply(page('File:A.jpg', 'CC BY 4.0')))?.credit).toBe(
      '사진: Kim & Co · CC BY 4.0',
    );
  });
  it('never credits "null": Ifremer photos name their archive in the title (#821)', () => {
    const by = (title: string) =>
      pickCommons(
        reply({
          title,
          imageinfo: [
            {
              url: 'https://upload.wikimedia.org/a.jpg',
              width: 1920,
              height: 1080,
              extmetadata: { LicenseShortName: { value: 'CC BY 4.0' }, Artist: { value: 'null' } },
            },
          ],
        }),
      )?.credit;
    expect(by('File:Vers géants (Ifremer 00530-64220).jpg')).toBe('사진: Ifremer · CC BY 4.0');
    expect(by('File:A.jpg')).toBe('사진: Wikimedia Commons · CC BY 4.0');
  });
  it('refuses share-alike, unknown, missing and tiny pictures', () => {
    for (const l of ['CC BY-SA 4.0', 'CC BY-NC 2.0', 'Fair use', ''])
      expect(pickCommons(reply(page('File:A.jpg', l)))).toBeNull();
    expect(pickCommons(reply({ title: 'File:A.jpg', missing: '' }))).toBeNull();
    expect(pickCommons(reply(page('File:A.jpg', 'CC0', { width: 159, height: 212 })))).toBeNull();
    expect(pickCommons(null)).toBeNull();
    const other = page('File:A.jpg', 'CC0', { thumburl: 'https://evil.example/a.jpg' });
    expect(pickCommons(reply(other))).toBeNull();
    const thumb = page('File:A.jpg', 'CC0', { thumburl: 'https://thumb.wikimedia.org/a.jpg' });
    expect(pickCommons(reply(thumb))).not.toBeNull();
  });
  it('refuses pictures marked as AI-made and authors whose photos proved unreliable', () => {
    const by = (meta: object) =>
      page('File:A.jpg', 'CC0', {
        extmetadata: { LicenseShortName: { value: 'CC0' }, ...meta },
      });
    for (const c of ['AI-generated images of trees|Ginkgo', 'Images generated by Midjourney'])
      expect(pickCommons(reply(by({ Categories: { value: c } })))).toBeNull();
    expect(pickCommons(reply(by({ Artist: { value: 'Steffen Bauer SaatPilot' } })))).toBeNull();
  });
  it('refuses photos whose credit would read as an AI picture (#1139)', () => {
    const by = (value: string) =>
      page('File:Station.jpg', 'CC BY 4.0', {
        extmetadata: { LicenseShortName: { value: 'CC BY 4.0' }, Artist: { value } },
      });
    for (const name of [
      'ChatGPT AI',
      '<a href="x">chatgpt_fan</a>',
      'Midjourney',
      'DALL·E 3',
      'AI',
    ])
      expect(pickCommons(reply(by(name))), name).toBeNull();
    // Real names that only look close.
    for (const name of ['International Gemini Observatory', 'Ai Weiwei', 'KAI', 'Dallen'])
      expect(pickCommons(reply(by(name))), name).not.toBeNull();
  });
  it('refuses photos whose credit would put a hate group on screen (#1080)', () => {
    const named = (meta: object) =>
      page('File:Buyeo 198.JPG', 'CC BY 3.0', {
        extmetadata: { LicenseShortName: { value: 'CC BY 3.0' }, ...meta },
      });
    for (const value of [
      'The original uploader was <a href="x">WaffenSS</a> at Korean Wikipedia.',
      'Waffen-SS',
      'nazi_fan88',
      // A Japanese ultranationalist society, on a photo in a Silla story (#1144).
      'Black Dragon Society',
      '黒龍会',
    ])
      expect(pickCommons(reply(named({ Artist: { value } })))).toBeNull();
    expect(pickCommons(reply(named({ Attribution: { value: 'WaffenSS' } })))).toBeNull();
    // Real names that only look close.
    for (const value of ['Ignazio Marino', 'Injo Park', 'Hans Waffenschmidt', 'Black Dragon'])
      expect(pickCommons(reply(named({ Artist: { value } })))).not.toBeNull();
  });
  it('keeps ordinary pictures of the same subjects', () => {
    const by = (meta: object) =>
      page('File:A.jpg', 'CC0', {
        extmetadata: { LicenseShortName: { value: 'CC0' }, ...meta },
      });
    expect(
      pickCommons(reply(by({ Categories: { value: 'Ginkgo biloba in Seoul' } }))),
    ).not.toBeNull();
  });
});

describe('life sound and text', () => {
  it('is read calmly by a man, without pops', () => {
    expect(paceOf('life').voice).toBe('male');
    expect(parseInt(paceOf('life').rate)).toBeLessThan(parseInt(paceOf('story').rate));
    const track = fakeTrack(life);
    const t = { ...track, clips: track.clips.map((c) => ({ ...c, file: 'a.mp3' })) };
    expect(sfxCues(t, 'life')).toEqual([]);
    expect(sfxCues(t, 'story').length).toBeGreaterThan(0);
  });
  it('says it is real, lists sources, and never claims to be made up', () => {
    const c = caption(life);
    expect(c).toContain('실제 기록');
    expect(c).not.toContain('재구성');
    expect(c).toContain(new URL(life.facts![0]!.url).hostname);
    expect(c).not.toContain('#논쟁');
    expect(seedCommentText(c)).toContain(life.outro.show);
  });
  it('is picked when the strategy is all life', () => {
    const list = [{ title: 'a', at: '2026-12-23T00:00:00Z', format: 'story' }];
    expect(nextFormat({ life: 1, story: 0 }, list, new Date('2026-12-23T01:00:00Z'))).toBe('life');
  });
});

describe('a life reel tied to a drama on air (#971)', () => {
  it('takes a short plain name, and only on life reels', () => {
    expect(checkScript({ ...SAMPLES.life, drama: '문무' })).toEqual([]);
    for (const drama of ['', '문'.repeat(21), '문무 --> x', 3])
      expect(checkScript({ ...SAMPLES.life, drama }).join()).toContain('작품 이름');
    expect(checkScript({ ...SAMPLES.card, drama: '문무' }).join()).toContain('작품 이름');
  });
});
