import { describe, expect, it } from 'vitest';
import { avoided, stale } from './sources.ts';

describe('avoided (default list)', () => {
  it('skips politics even when only names or jargon show it', () => {
    for (const t of [
      '한준호 사퇴 안 하고 버틴다고 하네요',
      '여론조사가 국정 성적표인가요?',
      '다시보는 최고위때 발언',
    ])
      expect(avoided(t), t).toBe(true);
  });
  it('skips hate, race and sex-work fights that never turn into a conversation', () => {
    for (const t of [
      '유게 인종차별 이슈는 이거 넘는거 못 본거 같음',
      '무슬림 탄압에 대한 반응',
      '성매매 업소를 갔었냐는 질문',
    ])
      expect(avoided(t), t).toBe(true);
  });
  it('keeps everyday arguments', () => {
    for (const t of ['축의금 5만원 vs 10만원', '쓰레드 댓글 3,400개로 불타는 강남맘 글'])
      expect(avoided(t), t).toBe(false);
  });
});

describe('avoid list for the new comment-heavy sources (#294)', () => {
  it('skips adult and gender-hate bait', () => {
    for (const t of [
      '(ㅎㅂ) 왁싱샵 사장 몸매',
      '여혐이 생겼다는 임산부',
      '남혐 논란',
      '후방주의 사진',
    ])
      expect(avoided(t), t).toBe(true);
  });
});

describe('stale (#301: no old evergreen debates)', () => {
  it('spots the usual old debates, whatever the spacing', () => {
    for (const t of [
      '부먹 찍먹 논쟁 또 시작',
      '민초단 모여라',
      '깻잎 논쟁 결론',
      '짜장 vs 짬뽕',
      '패딩 논쟁',
    ])
      expect(stale(t), t).toBe(true);
  });
  it('lets today’s concrete stories through', () => {
    for (const t of [
      '시댁 김장 안 가면 이상한가요',
      '축의금 5만원 vs 10만원',
      '회식 강제 참석 맞나요',
    ])
      expect(stale(t), t).toBe(false);
  });
});
