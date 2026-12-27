/**
 * The cover in use, then the three frames YouTube picked itself. Until the channel is verified
 * YouTube refuses our own cover and shows one of those frames (#885).
 * `t` keeps the picture server from answering with the cover from before a change.
 */
export const coverUrls = (id: string, t: number) =>
  ['hqdefault', 'hq1', 'hq2', 'hq3'].map((n) => `https://i.ytimg.com/vi/${id}/${n}.jpg?t=${t}`);
