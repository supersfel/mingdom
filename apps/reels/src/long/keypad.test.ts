import { describe, expect, it } from 'vitest';
import { keypadError, keysOf } from './keypad.ts';

const PHONE = ['123', '456', '789', '*0#'];
const CALC = ['789', '456', '123', '0'];

describe('number keys drawn side by side (#1098)', () => {
  it('has one key per character, in its row and column', () => {
    const keys = keysOf(PHONE);
    expect(keys).toHaveLength(12);
    expect(keys.find((k) => k.key === '1')).toMatchObject({ row: 0, col: 0 });
    expect(keysOf(CALC).find((k) => k.key === '1')).toMatchObject({ row: 2, col: 0 });
  });
  it('centres a short row under a wide one', () => {
    expect(keysOf(CALC).find((k) => k.key === '0')).toMatchObject({ row: 3, col: 1 });
  });
  it('counts up from 1, then 0, then the signs, wherever they sit', () => {
    const inOrder = (rows: string[]) =>
      [...keysOf(rows)].sort((a, b) => a.order - b.order).map((k) => k.key);
    expect(inOrder(PHONE).join('')).toBe('1234567890*#');
    expect(inOrder(CALC).join('')).toBe('1234567890');
  });
  it('leaves blanks out but keeps their place', () => {
    expect(keysOf(['1 3'])).toMatchObject([
      { key: '1', col: 0 },
      { key: '3', col: 2 },
    ]);
  });
  it('takes one to three named pads that fit the screen', () => {
    const ok = { rows: PHONE, label: '전화기' };
    expect(keypadError({ items: [ok] })).toBeNull();
    expect(
      keypadError({
        items: [
          { ...ok, lit: '1' },
          { rows: CALC, label: '계산기' },
        ],
      }),
    ).toBeNull();
    for (const items of [
      undefined,
      [],
      [ok, ok, ok, ok],
      [{ ...ok, label: ' ' }],
      [{ ...ok, rows: [] }],
      [{ ...ok, rows: ['12a'] }],
      [{ ...ok, rows: ['   '] }],
      [{ ...ok, rows: ['12345678901'] }],
      [{ ...ok, rows: Array(10).fill('1') }],
      [{ rows: CALC, label: '계산기', lit: '#' }],
    ])
      expect(keypadError({ items })).toContain('keypad');
  });
});
