/** Can a viewer open the sources in a long-form description? (#907) */

/** What came back: the status (null = no answer) and the address it ended on. */
export type Opened = { status: number | null; finalUrl: string };

const LOGIN = /^\/(auth|login|signin|sign-in|sso)(\/|$)/i;

/** Statuses that say "no such page". */
export const isGone = (status: number | null): boolean => status === 404 || status === 410;

/**
 * What is wrong with a source, or null. '바꾸기' = replace it, '직접 보기' = check in a browser.
 * `home` is what the site's front page answered, asked only when the source looks gone: nature.com
 * sent this PC a 404 for every page, the front one too, so no single page was missing (#1026).
 */
export function linkProblem(
  url: string,
  { status, finalUrl }: Opened,
  home: number | null = null,
): string | null {
  if (status === null) return '직접 보기: 응답 없음';
  if (status === 401) return '바꾸기: 로그인해야 열려요';
  if (isGone(status) && isGone(home)) return `직접 보기: 사이트 전체가 안 열려요 (${status})`;
  if (isGone(status)) return `바꾸기: 없는 주소예요 (${status})`;
  // Many sites turn scripts away but open for people, and a 5xx may pass.
  if (status >= 400) return `직접 보기: ${status}`;
  const to = new URL(finalUrl);
  if (finalUrl !== url && LOGIN.test(to.pathname)) return '바꾸기: 로그인 화면으로 넘어가요';
  if (to.pathname === '/' && !to.search && new URL(url).pathname !== '/')
    return '바꾸기: 첫 화면으로 넘어가요';
  return null;
}
