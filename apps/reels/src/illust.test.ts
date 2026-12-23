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

  it('prefers the grown-up variant over the school one, unless the search asks for school (#550)', () => {
    // 2026-12-16: a husband who stopped talking opened with three pupils in school uniform.
    const pupils = ill('無視のイラスト（学生）', undefined, 'リクエスト 友達 学校 違反');
    const adults = ill('無視のイラスト（私服・大人）', undefined, 'リクエスト 友達 生活 違反');
    expect(pickIllust([pupils, adults], new Set(), '無視')?.title).toBe(adults.title);
    expect(pickIllust([pupils], new Set(), '無視')?.title).toBe(pupils.title);
    const school = ill('学生の無視のイラスト', undefined, '学校');
    expect(pickIllust([school, adults], new Set(), '無視 学生')?.title).toBe(school.title);
    const kid = ill('子育てに疲れた母親のイラスト', undefined, 'こども 家族');
    const mom = ill('子育てのイラスト（母親）', undefined, '家族');
    expect(pickIllust([kid, mom], new Set(), '子育て')?.title).toBe(kid.title);
  });

  it('puts pictures full of Japanese writing last (#550)', () => {
    const essay = ill('反省文のイラスト', undefined, '書類 違反');
    const sorry = ill('反省・後悔のイラスト（女性）', undefined, 'ポーズ');
    expect(pickIllust([essay, sorry], new Set(), '反省')?.title).toBe(sorry.title);
    const sign = ill(
      'お辞儀をする店員と「売り切れました」のイラスト（女性）',
      undefined,
      'メッセージ',
    );
    const bow = ill('お辞儀をする店員さんのイラスト（女性）', undefined, 'ポーズ');
    expect(pickIllust([sign, bow], new Set(), 'お辞儀')?.title).toBe(bow.title);
    // text-art posts are the writing itself: never in a Korean reel
    const queue = ill('「最後尾はこちらです」のイラスト文字', undefined, 'お辞儀 メッセージ 文字');
    expect(pickIllust([queue], new Set(), 'お辞儀')).toBeUndefined();
  });

  it('keeps gift boxes with a lettered のし紙 behind a plain one (#741)', () => {
    // 2026-12-23: the thumbnail showed a big "お歳暮" on the box.
    const box = ill('お歳暮のイラスト', undefined, 'のし紙が巻かれたお中元用の贈り物の箱 日本');
    const man = ill('お歳暮を渡す人のイラスト', undefined, '箱に入ったお歳暮を渡している男性');
    expect(pickIllust([box, man], new Set(), 'お歳暮')?.title).toBe(man.title);
    const card = ill('プリペイドカードのイラスト', undefined, '「GIFT」と書かれた 贈り物');
    const wrap = ill('風呂敷に包まれた箱のイラスト', undefined, '贈り物');
    expect(pickIllust([card, wrap], new Set(), '贈り物')?.title).toBe(wrap.title);
  });

  it('never picks a greeting-card template or a drawing known to carry big letters (#741)', () => {
    // "引越し" picked a postcard form full of text; the truck has "引越" painted on its side.
    const form = ill('引越しのお知らせハガキのテンプレート「引越ししました」');
    const truck = ill(
      '引っ越しのトラックのイラスト',
      'https://blogger.googleusercontent.com/img/b/x/s72-c/car_truck_hikkoshi.png',
      '引越し業者のトラック',
    );
    const worker = ill('大きな荷物を運ぶ作業員のイラスト（笑顔）', undefined, '引越し 職業');
    expect(pickIllust([form, truck, worker], new Set(), '引越し')?.title).toBe(worker.title);
    expect(pickIllust([form, truck], new Set(), '引越し')).toBeUndefined();
  });

  it('never picks a lettered sign, told by the file name (#741)', () => {
    // "宅配" picked a sign saying 置き配をお願いします above two small people.
    const sign = ill(
      '置き配のお願いのイラスト',
      'https://blogger.googleusercontent.com/img/b/x/s72-c/message_okihai_onegai.png',
      '宅配',
    );
    expect(pickIllust([sign], new Set(), '宅配')).toBeUndefined();
  });

  it('prefers the whole word over a longer word that starts with it (#550)', () => {
    const essay = ill('反省文のイラスト');
    const sorry = ill('反省・後悔のイラスト（男性）');
    expect(pickIllust([essay, sorry], new Set(), '反省')?.title).toBe(sorry.title);
    // a title match still beats a description-only match
    const other = ill('落ち込む人のイラスト', undefined, '反省');
    expect(pickIllust([other, essay], new Set(), '反省')?.title).toBe(essay.title);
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
