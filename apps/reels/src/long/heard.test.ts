import { describe, expect, it } from 'vitest';
import { compareHeard, parseSrt } from './heard.ts';

const srt = (...cues: [string, string][]) =>
  cues
    .map(([at, text], i) => `${i + 1}\n00:${at},500 --> 00:59:59,000\n${text}`)
    .join('\r\n\r\n')
    .replace(/(?<!\r)\n/g, '\r\n');

describe('parseSrt', () => {
  it('reads the start in seconds and the words, without the numbering', () => {
    expect(parseSrt(srt(['00:03', '400도인데도\n끓지 않는'], ['01:02', '물을']))).toEqual([
      { start: 3.5, text: '400도인데도 끓지 않는' },
      { start: 62.5, text: '물을' },
    ]);
  });
});

describe('compareHeard', () => {
  const heard = (script: string, ...cues: [string, string][]) =>
    compareHeard([script], parseSrt(srt(...cues)));

  it('finds nothing when the captions only write it another way', () => {
    const r = heard(
      '수심 200미터, 약 100킬로그램입니다. 높이 3만6천 킬로미터, 2천 도, 90퍼센트나 됩니다.',
      ['00:01', '수심 200m 약 100kg입니다 높이 36,000km 2000도 90%나 됩니다'],
    );
    expect(r).toEqual({ share: 1, spots: [] });
  });

  it('leaves out what sounds the same', () => {
    const r = heard('오징어 새우 떼였죠. 해치가 닫히고 물이 창문을 덮습니다.', [
      '00:01',
      '오징어 새우 때였죠 해치가 다치고 물이 창문을 덮습니다',
    ]);
    expect(r.spots).toEqual([]);
  });

  it('knows numbers the script spells out', () => {
    const r = heard('백만 년에 한 번, 발을 디딘 사람은 스물일곱 명이고 사흘쯤 걸렸습니다.', [
      '00:01',
      '100만 년에 한 번 발을 디딘 사람은 27명이고 4흘쯤 걸렸습니다',
    ]);
    expect(r.spots).toEqual([]);
  });

  it('shows a number heard as another number, however close it sounds', () => {
    const r = heard('이 산의 높이는 8849미터이고 오늘은 맑습니다.', [
      '00:07',
      '이 산의 높이는 8848m이고 오늘은 맑습니다',
    ]);
    expect(r.spots).toHaveLength(1);
    expect(r.spots[0]).toMatchObject({ at: 7.5, wrote: '9', heard: '8' });
  });

  it('shows words that were not heard, with the time and the words around', () => {
    const r = heard(
      '배가 천천히 가라앉습니다. 망간단괴라는 금속 덩어리가 바닥에 있습니다.',
      ['00:01', '배가 천천히 가라앉습니다'],
      ['00:09', '라는 금속 덩어리가 바닥에 있습니다'],
    );
    expect(r.spots).toHaveLength(1);
    expect(r.spots[0]!.wrote).toBe('망간단괴');
    expect(r.spots[0]!.heard).toBe('');
    expect(r.spots[0]!.at).toBe(9.5);
    expect(r.spots[0]!.around).toBe('라앉습니다[망간단괴]라는금속덩');
  });

  it('says nothing was heard when there are no captions', () => {
    expect(compareHeard(['안녕하세요'], []).share).toBe(0);
  });
});
