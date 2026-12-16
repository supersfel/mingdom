import { describe, expect, it } from 'vitest';
import {
  bigIllustUrl,
  ILLUST_CREDIT,
  illustSearchUrl,
  isJapanese,
  MAX_PICS,
  parseIllustFeed,
  pickIllust,
  type Illust,
} from './illust.ts';
import { checkScript, SAMPLES } from './script.ts';

const ill = (
  title: string,
  url = `https://blogger.googleusercontent.com/img/b/x/s72-c/${title}.png`,
  text = '',
): Illust => ({
  title,
  url,
  text,
});

describe('いらすとや illustrations (#316)', () => {
  it('sends Japanese search words to いらすとや and English ones to the photo search', () => {
    expect(isJapanese('騒音')).toBe(true);
    expect(isJapanese('鍵の束')).toBe(true);
    expect(isJapanese('house keys')).toBe(false);
    expect(isJapanese('층간소음')).toBe(false);
  });

  it('asks the site feed for a few posts matching the words', () => {
    const u = new URL(illustSearchUrl('騒音'));
    expect(u.origin + u.pathname).toBe('https://www.irasutoya.com/feeds/posts/summary');
    expect(u.searchParams.get('q')).toBe('騒音');
    expect(u.searchParams.get('alt')).toBe('json');
    expect(Number(u.searchParams.get('max-results'))).toBeLessThanOrEqual(10);
  });

  it('reads titles and image urls from the feed, skipping entries without an image', () => {
    const feed = {
      feed: {
        entry: [
          {
            title: { $t: 'うるさいスピーカーのイラスト' },
            summary: { $t: ' 大音量で騒音を撒き散らすスピーカーのイラストです。 ' },
            category: [{ term: 'マナー' }, { term: '家電' }],
            media$thumbnail: { url: 'https://blogger.googleusercontent.com/a/s72-c/speaker.png' },
          },
          { title: { $t: '画像なし' } },
        ],
      },
    };
    expect(parseIllustFeed(feed)).toEqual([
      {
        title: 'うるさいスピーカーのイラスト',
        url: 'https://blogger.googleusercontent.com/a/s72-c/speaker.png',
        text: '大音量で騒音を撒き散らすスピーカーのイラストです。 マナー 家電',
      },
    ]);
    expect(parseIllustFeed({})).toEqual([]);
  });

  it('only keeps images from the site’s own image host', () => {
    expect(
      parseIllustFeed({
        feed: {
          entry: [{ title: { $t: 'x' }, media$thumbnail: { url: 'https://evil.example/x.png' } }],
        },
      }),
    ).toEqual([]);
  });

  it('picks a single illustration, not a collection page, and not one used already', () => {
    const list = [
      ill(
        'いろいろなお稲荷様のイラスト',
        'https://blogger.googleusercontent.com/img/b/x/s72-c/thumbnail_inari.jpg',
      ),
      ill('鍵の束のイラスト'),
      ill('サウナの鍵のイラスト'),
    ];
    expect(pickIllust(list)?.title).toBe('鍵の束のイラスト');
    expect(pickIllust(list, new Set([list[1]!.url]))?.title).toBe('サウナの鍵のイラスト');
    expect(pickIllust([list[0]!])).toBeUndefined();
  });

  it('skips a picture that has nothing to do with the search word (#538)', () => {
    // 2026-12-16: "一人旅" got a VR-goggles dinner picture because the site search is fuzzy.
    const vr = ill('VRゴーグルで食事をする人たちのイラスト', undefined, '仮想空間で旅行気分');
    expect(pickIllust([vr], new Set(), '一人旅')).toBeUndefined();
    const solo = ill('一人旅のイラスト');
    expect(pickIllust([vr, solo], new Set(), '一人旅')?.title).toBe('一人旅のイラスト');
  });

  it('accepts a match in the description or labels, but prefers one in the title', () => {
    const kids = ill('離婚のイラスト「間に挟まれた子供」', undefined, '夫婦喧嘩の間の子供 家族');
    const fight = ill('夫婦喧嘩のイラスト', undefined, '夫婦が怒りながら言い合い 家族');
    expect(pickIllust([kids], new Set(), '夫婦喧嘩')?.title).toBe(kids.title);
    expect(pickIllust([kids, fight], new Set(), '夫婦喧嘩')?.title).toBe('夫婦喧嘩のイラスト');
  });

  it('needs every word of a multi-word search', () => {
    const trip = ill('お土産を持つ人のイラスト（女性）', undefined, '旅行のお土産 旅行');
    expect(pickIllust([trip], new Set(), '妻 旅行')).toBeUndefined();
    expect(pickIllust([trip], new Set(), 'お土産 旅行')?.title).toBe(trip.title);
  });

  it('asks for the 800 px image instead of the 72 px thumbnail', () => {
    expect(bigIllustUrl('https://blogger.googleusercontent.com/img/b/x/s72-c/key.png')).toBe(
      'https://blogger.googleusercontent.com/img/b/x/s800/key.png',
    );
  });

  it('credits the site the way it asks', () => {
    expect(ILLUST_CREDIT).toContain('いらすとや');
  });

  it('keeps a reel well under the site’s 20-per-video free limit', () => {
    expect(MAX_PICS).toBeLessThanOrEqual(12);
    const lines = Array.from({ length: 7 }, (_, i) => ({
      say: `장면 ${i} 이야기예요.`,
      pic: `絵${i}`,
    }));
    const many = { ...SAMPLES.story, hook: { ...SAMPLES.story.hook, pic: '絵' }, lines };
    expect(checkScript(many)).toEqual([]);
    const tooMany = {
      ...many,
      lines: Array.from({ length: MAX_PICS + 1 }, (_, i) => ({ say: `${i}`, pic: `絵${i}` })),
    };
    expect(checkScript(tooMany).join()).toMatch(/그림/);
  });
});
