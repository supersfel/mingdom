import { describe, expect, it } from 'vitest';
import { linkProblem } from './links.ts';

const url = 'https://a.example.org/muon.htm';
const at = (status: number | null, finalUrl = url) => linkProblem(url, { status, finalUrl });

describe('linkProblem', () => {
  it('is quiet when the page opens', () => {
    expect(at(200)).toBeNull();
    expect(at(200, 'https://a.example.org/new-place/muon')).toBeNull();
  });

  it('finds a login wall, by status or by where it lands', () => {
    expect(at(401)).toMatch(/^바꾸기.*로그인/);
    expect(at(200, 'https://auth.example.org/auth/realms/x?client_id=1')).toMatch(
      /^바꾸기.*로그인/,
    );
    expect(at(200, 'https://a.example.org/login?next=muon')).toMatch(/^바꾸기.*로그인/);
  });

  it('does not take an ordinary page about authors for a login', () => {
    expect(at(200, 'https://a.example.org/authors/login-history')).toBeNull();
  });

  it('finds dead pages and pages that fall back to the front page', () => {
    expect(at(404)).toMatch(/^바꾸기.*404/);
    expect(at(410)).toMatch(/^바꾸기.*410/);
    expect(at(200, 'https://a.example.org/')).toMatch(/^바꾸기.*첫 화면/);
  });

  it('keeps a source that is itself a front page', () => {
    const home = 'https://a.example.org/';
    expect(linkProblem(home, { status: 200, finalUrl: home })).toBeNull();
    const query = 'https://a.example.org/?p=235101';
    expect(linkProblem(query, { status: 200, finalUrl: query })).toBeNull();
  });

  it('only asks for a look when a site may just be refusing scripts or resting', () => {
    expect(at(403)).toMatch(/^직접 보기.*403/);
    expect(at(503)).toMatch(/^직접 보기.*503/);
    expect(at(null)).toMatch(/^직접 보기.*응답 없음/);
  });

  it('does not call a page gone when the whole site answers 404 (#1026)', () => {
    const gone = { status: 404, finalUrl: url };
    expect(linkProblem(url, gone, 404)).toMatch(/^직접 보기.*사이트 전체/);
    expect(linkProblem(url, gone, 200)).toMatch(/^바꾸기.*404/);
    expect(linkProblem(url, gone, null)).toMatch(/^바꾸기.*404/);
  });
});
