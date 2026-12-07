import { describe, expect, it } from 'vitest';
import { avoided } from './sources.ts';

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
