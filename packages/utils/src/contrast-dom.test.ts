// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { auditContrast, contrastAuditSource } from './contrast';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('auditContrast (walks a page for unreadable text)', () => {
  it('flags white text on a light card, the dark-mode bug', () => {
    document.body.innerHTML = `
      <div style="background: #101217; color: #f1f3f6">
        <p>잘 보이는 글</p>
        <div style="background: #fff6e9"><button id="bad" style="background: transparent">안 보이는 버튼</button></div>
      </div>`;
    const bad = document.getElementById('bad');
    if (bad) bad.style.color = 'rgb(241, 243, 246)';
    const problems = auditContrast(document, { visibleOnly: false });
    expect(problems.map((p) => p.text)).toEqual(['안 보이는 버튼']);
    expect(problems[0]?.ratio).toBeLessThan(1.2);
  });

  it('passes readable text and skips text over images it cannot judge', () => {
    document.body.innerHTML = `
      <main style="background: #ffffff; color: #1b1f27">
        <h1>제목</h1>
        <div style="background-image: url(x.png); color: #fff">사진 위 글자</div>
      </main>`;
    expect(auditContrast(document, { visibleOnly: false })).toEqual([]);
  });

  it('counts see-through layers and faded text', () => {
    document.body.innerHTML = `
      <div style="background: #ffffff">
        <p style="color: rgba(0, 0, 0, 0.2)">흐린 글자</p>
      </div>`;
    expect(auditContrast(document, { visibleOnly: false })).toHaveLength(1);
  });
});

describe('contrastAuditSource', () => {
  it('ships a standalone copy that runs inside a page', () => {
    document.body.innerHTML = `<div style="background: #fff6e9"><b style="color: #f1f3f6">x</b></div>`;
    const run = new Function(
      'doc',
      `${contrastAuditSource()}\nreturn auditContrast(doc, { visibleOnly: false });`,
    ) as (doc: Document) => unknown[];
    expect(run(document)).toHaveLength(1);
  });
});

describe('auditContrast on gradients', () => {
  it('checks text against every color of a gradient', () => {
    document.body.innerHTML = `
      <div style="background: linear-gradient(90deg, #3b2410, #fbf6ea)">
        <span style="color: #ffffff">반은 안 보여요</span>
      </div>
      <div style="background: repeating-linear-gradient(45deg, #fbf6ea 0 8px, #f3ead6 8px 16px)">
        <span style="color: #3a2a20">잘 보여요</span>
      </div>`;
    expect(auditContrast(document, { visibleOnly: false }).map((p) => p.text)).toEqual([
      '반은 안 보여요',
    ]);
  });
});

describe('auditContrast on gradients written as rgb()', () => {
  it('reads rgb() color stops, as real browsers report them', () => {
    document.body.innerHTML = `
      <div style="background: #101217"><span id="coin" style="color: #ffffff">₩</span></div>`;
    const coin = document.getElementById('coin');
    if (coin) {
      coin.style.backgroundImage =
        'radial-gradient(circle at 35% 30%, rgb(255, 226, 154), rgb(242, 179, 61))';
    }
    expect(auditContrast(document, { visibleOnly: false })).toHaveLength(1);
  });
});
