import type { ClockScript } from './clock.ts';
import type { ReelFormat, Script } from './script.ts';
import type { SimScript } from './sim.ts';

/**
 * How a finished reel is stored as a GitHub release (prerelease, tag `reels/…`):
 * name = title, assets = reel.mp4 + thumb.jpg, body = the post caption + photo credits + a hidden
 * meta comment. hq's 릴스 tab reads the same format (apps/hq/src/shared/reels.ts).
 */
export interface ReelMeta {
  format: ReelFormat;
  /** Length in seconds, one decimal. */
  seconds: number;
  /** The drama on air this answers; the upload puts it in the YouTube title (#971). */
  drama?: string;
}

const META = /<!-- reel (\{.*?\}) -->/;
const BASE_TAGS = ['#논쟁', '#댓글토론', '#오늘의이슈'];
/** Said under every reel (#395): the story and comments are ours, not copied or real quotes. */
export const RECONSTRUCTED = '※ 화제가 된 상황을 바탕으로 재구성한 이야기예요. 댓글도 예시예요.';

/** Life reels (#749) are the opposite: only what public records say. */
export const TRUE_STORY = '※ 공개된 실제 기록과 사진을 바탕으로 만든 이야기예요.';
const LIFE_TAGS = ['#실화', '#인물', '#역사'];

/** `reels/20261207-0930-card`, in Korean time. */
export function releaseTag(at: Date, format: ReelFormat): string {
  const k = new Date(at.getTime() + 9 * 3600_000).toISOString();
  return `reels/${k.slice(0, 10).replace(/-/g, '')}-${k.slice(11, 16).replace(':', '')}-${format}`;
}

/** The text to paste under the reel when posting. */
export function caption(s: Script): string {
  const ask = s.vote
    ? `${s.vote.question}\n1) ${s.vote.a}\n2) ${s.vote.b}\n댓글로 1 또는 2 남겨 주세요!`
    : (s.ask ?? s.outro.show);
  if (s.format === 'life') {
    const urls = [...new Set((s.facts ?? []).map((f) => f.url))].map((u) => `- ${u}`);
    const tied = s.drama ? `드라마 「${s.drama}」의 시대를 실제 기록으로 찾아봤어요.\n\n` : '';
    const tags = s.drama ? [`#${s.drama.replace(/ /g, '')}`, ...LIFE_TAGS] : LIFE_TAGS;
    return `${s.title}\n\n${ask}\n\n${tied}${TRUE_STORY}\n참고한 곳\n${urls.join('\n')}\n\n${tags.join(' ')}`;
  }
  return `${s.title}\n\n${ask}\n\n${RECONSTRUCTED}\n\n${BASE_TAGS.join(' ')}`;
}

export function releaseBody(s: Script, seconds: number, credits: string[]): string {
  const meta: ReelMeta = {
    format: s.format,
    seconds: Math.round(seconds * 10) / 10,
    ...(s.drama && { drama: s.drama }),
  };
  const photo = credits.length ? `\n\n${[...new Set(credits)].join('\n')}` : '';
  return `${caption(s)}${photo}\n\n<!-- reel ${JSON.stringify(meta)} -->\n`;
}

/** A voiceless data sim's caption (#1023): the question, then where every number comes from. */
export function simCaption(s: SimScript | ClockScript): string {
  const list = (xs: string[]) => xs.map((x) => `- ${x}`).join('\n');
  return `${s.title}\n\n${s.ask}\n\n자료\n${list(s.sources)}\n\n가정·연출\n${list(s.assume)}\n\n#통계 #시뮬레이션 #한국`;
}

export function simReleaseBody(s: SimScript | ClockScript, seconds: number): string {
  const meta: ReelMeta = { format: 'sim', seconds: Math.round(seconds * 10) / 10 };
  return `${simCaption(s)}\n\n<!-- reel ${JSON.stringify(meta)} -->\n`;
}

export function readMeta(body: string): ReelMeta | null {
  const m = META.exec(body);
  if (!m) return null;
  try {
    const x = JSON.parse(m[1]!) as Partial<ReelMeta>;
    if (typeof x.format !== 'string' || typeof x.seconds !== 'number') return null;
    return {
      format: x.format,
      seconds: x.seconds,
      ...(typeof x.drama === 'string' && { drama: x.drama }),
    };
  } catch {
    return null;
  }
}
