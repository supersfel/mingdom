import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
const rule = (selector: string) => {
  const at = css.indexOf(`\n${selector} {`);
  return at < 0 ? '' : css.slice(at, css.indexOf('}', at));
};

describe('바텀시트 스크롤 (#583, 사용자 2026-12-17 "여기서 스크롤이 안 돼")', () => {
  it('lets a finger scroll the sheet: only the handle is for dragging it closed', () => {
    expect(rule('.sheet')).not.toMatch(/touch-action:\s*none/);
    expect(rule('.sheet')).toMatch(/overscroll-behavior:\s*contain/);
    expect(rule('.sheet__handle')).toMatch(/touch-action:\s*none/);
  });
});

describe('화면 제목 줄바꿈 (#601)', () => {
  it('wraps the big screen title between words, never inside one ("있어 / 요")', () => {
    expect(rule('.screen-header h1')).toMatch(/word-break:\s*keep-all/);
  });
});
