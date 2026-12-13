/**
 * Is the automatic work still going? (#444) Checked hourly by GitHub Actions, which does not
 * depend on the PC, so a stopped PC or Claude app is noticed and pushed to the phone.
 */

/** autopilot runs every 3 hours; two missed runs and a bit = stopped. */
export const LOOP_MAX_H = 7;
/** Reels come up to 3 a day at 08·12·19 KST; the overnight gap is about 13 hours. */
export const REELS_MAX_H = 15;

const hoursSince = (iso: string | null, now: Date) =>
  iso ? Math.floor((now.getTime() - Date.parse(iso)) / 3_600_000) : Infinity;

export function watchdog({
  now,
  lastLogAt,
  lastReelAt,
}: {
  now: Date;
  lastLogAt: string | null;
  lastReelAt: string | null;
}): string[] {
  const problems: string[] = [];
  const loop = hoursSince(lastLogAt, now);
  if (loop > LOOP_MAX_H)
    problems.push(
      `자동 루프(autopilot)가 ${Number.isFinite(loop) ? `${loop}시간째` : '한 번도'} 일지(#442)를 안 남겼어요. PC나 Claude 앱이 꺼졌을 수 있어요.`,
    );
  const reels = hoursSince(lastReelAt, now);
  if (reels > REELS_MAX_H)
    problems.push(
      `릴스가 ${Number.isFinite(reels) ? `${reels}시간째` : '한 번도'} 안 나왔어요. 자동 실행(클라우드·PC)을 확인해야 해요.`,
    );
  return problems;
}
