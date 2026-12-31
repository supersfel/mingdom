import { describe, expect, it } from 'vitest';
import { checkLong } from './long.ts';
import { tableError, tableLayout } from './table.ts';

const ROWS = [
  { name: '지름', value: '150mm' },
  { name: '높이', value: '142mm' },
  { name: '구멍 개수' },
];

describe('a table with a row that is not there (#1093)', () => {
  it('fits the rows above the subtitle, whatever their number', () => {
    for (const n of [2, 3, 6]) {
      const { height, size } = tableLayout(n);
      expect(height * n).toBeLessThanOrEqual(640);
      expect(size).toBeGreaterThanOrEqual(44);
      expect(size).toBeLessThan(height);
    }
  });
  it('brings the rows in one by one, all up by 1.5 s', () => {
    const at = tableLayout(6).at;
    expect(at).toHaveLength(6);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(new Set(at).size).toBe(6);
    expect(at[5]! + 0.25).toBeLessThanOrEqual(1.5);
  });
  it('takes a title and two to six rows, a value left out for the missing one', () => {
    expect(tableError({ title: '연탄 품질 기준', rows: ROWS })).toBeNull();
    for (const bad of [
      {},
      { title: ' ', rows: ROWS },
      { title: '기준', rows: ROWS.slice(0, 1) },
      { title: '기준', rows: Array(7).fill(ROWS[0]) },
      { title: '기준', rows: [ROWS[0], { name: '' }] },
      { title: '기준', rows: [ROWS[0], { name: '높이', value: ' ' }] },
      { title: '기준', rows: [ROWS[0], { name: '높이', value: 142 }] },
      { title: '기준', rows: [ROWS[0], { name: '열두 자를 넘는 아주 긴 이름' }] },
      { title: '기준', rows: [{ name: '구멍' }, { name: '색' }] },
    ])
      expect(tableError(bad)).toContain('table');
  });
  it('is one of the charts a script may use', () => {
    const errors = (rows: unknown) =>
      JSON.stringify(
        checkLong({
          title: '제목',
          hook: '첫 줄',
          sources: [],
          chapters: [
            { title: '장', lines: [{ say: '말', chart: { kind: 'table', title: '기준', rows } }] },
          ],
        } as never),
      );
    expect(errors(ROWS)).not.toContain('chart');
    expect(errors([])).toContain('table chart');
  });
});
