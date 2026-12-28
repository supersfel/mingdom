/**
 * The cover in use, then the three frames YouTube picked itself. Until the channel is verified
 * YouTube refuses our own cover and shows one of those frames (#885).
 * `t` keeps the picture server from answering with the cover from before a change.
 */
export const coverUrls = (id: string, t: number) =>
  ['hqdefault', 'hq1', 'hq2', 'hq3'].map((n) => `https://i.ytimg.com/vi/${id}/${n}.jpg?t=${t}`);

/** Right after an upload the pictures do not exist yet, which is not a failure (#954). */
export const coverMissing = (status: number) =>
  status === 404
    ? '유튜브가 표지 그림을 아직 만드는 중이에요. 10분 뒤 다시 돌려요'
    : `표지 그림을 못 받았어요: ${status}`;
