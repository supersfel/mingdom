import { describe, expect, it } from 'vitest';
import { doneComment, readRequest } from './requests.ts';

const issue = (body: string | null, labels: string[] = ['reels:request']) => ({
  number: 300,
  title: '릴스 요청: 탕수육 부먹 찍먹',
  body,
  created_at: '2026-12-07T01:00:00Z',
  labels: labels.map((name) => ({ name })),
});

describe('readRequest', () => {
  it('reads what hq wrote into the issue (apps/hq/src/shared/reels.ts requestIssue)', () => {
    const body =
      '앱에서 보낸 릴스 요청이에요.\n\n<!-- reel-request {"topic":"탕수육 부먹 찍먹","format":"card"} -->\n';
    expect(readRequest(issue(body))).toEqual({
      number: 300,
      topic: '탕수육 부먹 찍먹',
      format: 'card',
      making: false,
    });
  });

  it('knows a request the PC already took', () => {
    const body = '<!-- reel-request {"topic":"","format":"auto"} -->';
    expect(readRequest(issue(body, ['reels:request', 'reels:making']))?.making).toBe(true);
  });

  it('ignores issues without a valid request', () => {
    expect(readRequest(issue(null))).toBeNull();
    expect(readRequest(issue('<!-- reel-request {"topic":1,"format":"auto"} -->'))).toBeNull();
    expect(readRequest(issue('<!-- reel-request {"topic":"a","format":"movie"} -->'))).toBeNull();
    expect(readRequest(issue('<!-- reel-request {broken -->'))).toBeNull();
  });
});

describe('doneComment', () => {
  it('links the finished reel', () => {
    expect(doneComment('https://github.com/supersfel/mingdom/releases/tag/reels/x')).toContain(
      'https://github.com/supersfel/mingdom/releases/tag/reels/x',
    );
  });
});
