import { describe, expect, it } from 'vitest';
import { foldReducer, initialFold, WIDE_MIN_PX } from './fold.ts';

const run = (...events: Parameters<typeof foldReducer>[1][]) =>
  events.reduce(foldReducer, initialFold(WIDE_MIN_PX + 280));

describe('fold detection', () => {
  it('starts open; a wide start means the fold can be detected', () => {
    const s = initialFold(880);
    expect(s.closed).toBe(false);
    expect(s.canDetect).toBe(true);
  });

  it('a narrow start (normal phone or cover screen) needs the lid button', () => {
    expect(initialFold(400).canDetect).toBe(false);
  });

  it('folding to the cover screen closes the lid, unfolding opens it', () => {
    expect(run({ type: 'size', width: 400 }).closed).toBe(true);
    expect(run({ type: 'size', width: 400 }, { type: 'size', width: 880 }).closed).toBe(false);
  });

  it('a narrow phone never closes from size alone', () => {
    const s = foldReducer(initialFold(400), { type: 'size', width: 380 });
    expect(s.closed).toBe(false);
  });

  it('starting on the cover screen then unfolding turns detection on', () => {
    const s = foldReducer(initialFold(400), { type: 'size', width: 880 });
    expect(s.canDetect).toBe(true);
    expect(foldReducer(s, { type: 'size', width: 400 }).closed).toBe(true);
  });

  it('going to the background closes only while armed (baking)', () => {
    expect(run({ type: 'visibility', hidden: true }).closed).toBe(false);
    const armed = run({ type: 'arm', armed: true }, { type: 'visibility', hidden: true });
    expect(armed.closed).toBe(true);
    // Coming back on the wide screen opens it again.
    expect(foldReducer(armed, { type: 'visibility', hidden: false }).closed).toBe(false);
  });

  it('on a phone without fold detection, the background does not close the lid', () => {
    let s = foldReducer(initialFold(400), { type: 'arm', armed: true });
    s = foldReducer(s, { type: 'visibility', hidden: true });
    expect(s.closed).toBe(false);
  });

  it('coming back while still on the cover screen stays closed', () => {
    const s = run(
      { type: 'arm', armed: true },
      { type: 'visibility', hidden: true },
      { type: 'size', width: 400 },
      { type: 'visibility', hidden: false },
    );
    expect(s.closed).toBe(true);
  });

  it('follows the device posture when the browser reports it', () => {
    expect(run({ type: 'posture', folded: true }).closed).toBe(true);
    expect(run({ type: 'posture', folded: true }, { type: 'posture', folded: false }).closed).toBe(
      false,
    );
  });

  it('the lid button always works', () => {
    const s = foldReducer(initialFold(400), { type: 'manual', closed: true });
    expect(s.closed).toBe(true);
    expect(foldReducer(s, { type: 'manual', closed: false }).closed).toBe(false);
  });

  it('returns the same object when nothing changes', () => {
    const s = initialFold(880);
    expect(foldReducer(s, { type: 'size', width: 900 })).toBe(s);
  });
});
