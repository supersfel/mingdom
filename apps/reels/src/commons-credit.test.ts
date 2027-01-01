import { describe, expect, it } from 'vitest';
import { creditName } from './commons-credit.ts';
import { commonsUrl, pickCommons } from './commons.ts';

/** Who took it (#950): CC BY asks for the author, and Commons often has a sentence there instead. */
describe('creditName', () => {
  it('finds the name inside "original uploader" and "taken by" sentences', () => {
    for (const [artist, name] of [
      ['The original uploader was <a href="x">WaffenSS</a> at Korean Wikipedia.', 'WaffenSS'],
      ['Original uploader was Good friend100 at en.wikipedia', 'Good friend100'],
      ['Taken by User:Visviva and released into the public domain.', 'Visviva'],
      ['No machine-readable author provided. Xauxa assumed (based on claims).', 'Xauxa'],
      ['Good friend100 (talk) 01:05, 29 January 2008 (UTC)', 'Good friend100'],
      [
        'Photograph by Michael David Hill, 2005. Original uploader was Miki at en.wikipedia',
        'Michael David Hill, 2005',
      ],
      ['[I, Alfred Leitner, took this photograph as part of a film]', 'Alfred Leitner'],
      ['Credit: NSO/NSF/AURA', 'NSO/NSF/AURA'],
      ['James St. John (jsj1771) https://www.flickr.com/people/a/', 'James St. John (jsj1771)'],
    ])
      expect(creditName({ artist })).toBe(name);
  });
  it('looks elsewhere when the author field names nobody', () => {
    const hendry = 'https://www.flickr.com/photos/hendry/189880438/';
    expect(creditName({ artist: "The user's homepage", source: hendry, user: 'Bot' })).toBe(
      'hendry (Flickr)',
    );
    expect(
      creditName({
        artist: 'I would appreciate being notified if you use my work outside Wikimedia.',
        source: 'Own work',
        user: 'Aktron',
      }),
    ).toBe('Aktron');
    expect(creditName({ attribution: 'Auckland Museum' })).toBe('Auckland Museum');
    expect(creditName({ source: '<a href="https://wellcomecollection.org/works/a">x</a>' })).toBe(
      'Wellcome Collection',
    );
  });
  it('prefers the asked-for attribution to whoever moved the file', () => {
    const artist = 'The original uploader was Daniel at English Wikipedia.';
    expect(creditName({ artist, attribution: 'babasteve' })).toBe('babasteve');
  });
  it('leaves ordinary names alone, also ones with "user" or "at" in them', () => {
    for (const artist of ['Kim &amp; Co', 'Jo from Brisbane, Australia', 'gary4now', '홍길동'])
      expect(creditName({ artist, attribution: 'other', user: 'Bot' })).toBe(
        artist.replace('&amp;', '&'),
      );
    expect(creditName({ artist: 'Robert at Picasa' })).toBe('Robert at Picasa');
  });
  it('never thanks the uploader for a work that is not theirs', () => {
    const anonymous = '<span>Anonymous</span><span style="display:none">Unknown author</span>';
    expect(creditName({ artist: anonymous, source: 'http://hdl.handle.net/1', user: 'M' })).toBe(
      '',
    );
    expect(creditName({ artist: 'null', user: 'Bot' })).toBe('');
    expect(creditName({})).toBe('');
  });
  it('shortens at a name, not in the middle of one', () => {
    expect(creditName({ artist: 'Tony Webster from Minneapolis, Minnesota, United States' })).toBe(
      'Tony Webster',
    );
    expect(
      creditName({ artist: 'NASA, ESA, H. Teplitz and M. Rafelski (IPAC/Caltech), A. Koekemoer' }),
    ).toBe('NASA, ESA, H. Teplitz and M. Rafelski 외');
    expect(
      creditName({ artist: 'Erkan Fidan (article author; photographer not separately credited)' }),
    ).toBe('Erkan Fidan');
    for (const artist of ['가'.repeat(90), 'word '.repeat(30)])
      expect(creditName({ artist }).length).toBeLessThanOrEqual(42);
  });
  it('stays quick on a long hostile field', () => {
    const t = performance.now();
    creditName({
      artist: '<'.repeat(50_000) + ' from '.repeat(20_000),
      source: 'a'.repeat(99_999),
    });
    expect(performance.now() - t).toBeLessThan(500);
  });
});

describe('a museum that left the maker blank (#954)', () => {
  it.each(['not researched', 'Not recorded', 'Artist unknown', 'N/A'])(
    'names the museum instead of "%s"',
    (artist) => {
      expect(creditName({ artist, attribution: 'Auckland Museum' })).toBe('Auckland Museum');
      expect(creditName({ artist })).toBe('');
    },
  );
});

describe('pickCommons credit', () => {
  const reply = (license: string, meta: object, user = 'Bot') => ({
    query: {
      pages: {
        1: {
          title: 'File:A.jpg',
          imageinfo: [
            {
              url: 'https://upload.wikimedia.org/a.jpg',
              width: 1920,
              height: 1080,
              user,
              extmetadata: { LicenseShortName: { value: license }, ...meta },
            },
          ],
        },
      },
    },
  });
  it('asks Commons who uploaded it', () => {
    expect(new URL(commonsUrl('File:A.jpg')).searchParams.get('iiprop')).toMatch(/\buser\b/);
  });
  it('keeps the agency in a long public domain signature: the description groups by it', () => {
    const Artist = { value: 'Jonathan Berry, National Science Foundation, Antarctica' };
    expect(pickCommons(reply('Public domain', { Artist }))?.credit).toBe(
      '사진: Jonathan Berry, National Science Foundat · 퍼블릭 도메인',
    );
    expect(pickCommons(reply('CC BY 2.0', { Artist }))?.credit).toBe(
      '사진: Jonathan Berry 외 · CC BY 2.0',
    );
  });
  it('writes the found name and says when a CC BY photo has none', () => {
    const own = { Artist: { value: "The user's homepage" }, Credit: { value: 'Own work' } };
    const named = pickCommons(reply('CC BY 2.0', own, 'Kim'));
    expect(named?.credit).toBe('사진: Kim · CC BY 2.0');
    expect(named?.unnamed).toBeUndefined();
    expect(pickCommons(reply('CC BY 2.0', {}))?.unnamed).toBe(true);
    expect(pickCommons(reply('CC0', {}))?.unnamed).toBeUndefined();
  });

  it('names the authors of a picture put together from others, not its file names (#1164)', () => {
    const artist =
      '<ul><li><a href="//x">HP-15C calculator, power on (24623476512).jpg</a>: <a href="//y">striegel</a></li>' +
      '<li><a href="//x">HP-15C Calculator-horizontal-2.jpg</a>: <a href="//y">Pittigrilli</a></li></ul>';
    expect(creditName({ artist, user: 'Uploader' })).toBe('striegel, Pittigrilli');
  });

  it('passes over the licence template left in the author field (#1164)', () => {
    const artist = 'You may select the license of your choice.';
    const source = '<span>Own work</span>';
    expect(creditName({ artist, source, user: 'Choikwangmo25' })).toBe('Choikwangmo25');
  });
});
