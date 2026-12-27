/** Can a viewer open the sources in a long-form description? (#907) */

/** What came back: the status (null = no answer) and the address it ended on. */
export type Opened = { status: number | null; finalUrl: string };

const LOGIN = /^\/(auth|login|signin|sign-in|sso)(\/|$)/i;

/** What is wrong with a source, or null. '바꾸기' = replace it, '직접 보기' = check in a browser. */
export function linkProblem(url: string, { status, finalUrl }: Opened): string | null {
  if (status === null) return '직접 보기: 응답 없음';
  if (status === 401) return '바꾸기: 로그인해야 열려요';
  if (status === 404 || status === 410) return `바꾸기: 없는 주소예요 (${status})`;
  // Many sites turn scripts away but open for people, and a 5xx may pass.
  if (status >= 400) return `직접 보기: ${status}`;
  const to = new URL(finalUrl);
  if (finalUrl !== url && LOGIN.test(to.pathname)) return '바꾸기: 로그인 화면으로 넘어가요';
  if (to.pathname === '/' && !to.search && new URL(url).pathname !== '/')
    return '바꾸기: 첫 화면으로 넘어가요';
  return null;
}
