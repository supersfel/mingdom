const URL_RE = /https?:\/\/[^\s<>"']+/;

/** One box for a memo or a link: the first http(s) link becomes the link, the rest the memo. */
export function splitNote(text: string): { body: string; url: string } {
  const url = URL_RE.exec(text)?.[0] ?? '';
  const body = (url ? text.replace(url, '') : text).replace(/[ \t]{2,}/g, ' ').trim();
  return { body, url };
}

/** YYYY-MM-DD in this phone's time zone (the day I wrote something down). */
export function localDate(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
