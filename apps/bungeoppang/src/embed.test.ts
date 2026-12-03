import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buzz, HQ_ORIGIN } from './embed.ts';

describe('inside the mingdom app', () => {
  it('asks mingdom to vibrate (a framed page cannot), only mingdom hears it', () => {
    const postMessage = vi.fn();
    const vibrate = vi.fn();
    const win = { parent: { postMessage } } as unknown as Window;
    buzz([30, 60], win, vibrate);
    expect(postMessage).toHaveBeenCalledWith(
      { type: 'mingdom:vibrate', pattern: [30, 60] },
      HQ_ORIGIN,
    );
    expect(vibrate).not.toHaveBeenCalled();
  });

  it('vibrates by itself when opened on its own', () => {
    const vibrate = vi.fn();
    const win = {} as Window;
    (win as unknown as { parent: Window }).parent = win;
    buzz([20], win, vibrate);
    expect(vibrate).toHaveBeenCalledWith([20]);
  });

  it('can only be framed by mingdom', () => {
    const headers = readFileSync(resolve(process.cwd(), 'public/_headers'), 'utf8');
    expect(headers).toContain(`frame-ancestors ${HQ_ORIGIN};`);
  });
});
