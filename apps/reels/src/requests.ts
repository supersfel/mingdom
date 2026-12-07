/**
 * Reels ordered from hq's 릴스 screen arrive as issues labelled `reels:request` with a hidden
 * `<!-- reel-request {...} -->` comment (written by apps/hq/src/shared/reels.ts requestIssue).
 * The PC takes one (adds `reels:making`, which hq shows as "만드는 중"), makes it, then comments
 * the release link and closes the issue.
 */
export const REQUEST_LABEL = 'reels:request';
export const MAKING_LABEL = 'reels:making';
const FORMATS = ['auto', 'card', 'story', 'top3'] as const;
type RequestFormat = (typeof FORMATS)[number];
const META = /<!-- reel-request (\{.*?\}) -->/;

export interface RequestIssue {
  number: number;
  body: string | null;
  labels: { name: string }[];
}

export interface Request {
  number: number;
  /** Empty = pick from today's hot topics. */
  topic: string;
  format: RequestFormat;
  making: boolean;
}

export function readRequest(i: RequestIssue): Request | null {
  const m = META.exec(i.body ?? '');
  if (!m) return null;
  let x: unknown;
  try {
    x = JSON.parse(m[1]!);
  } catch {
    return null;
  }
  const { topic, format } = (x ?? {}) as Record<string, unknown>;
  if (typeof topic !== 'string' || !FORMATS.includes(format as RequestFormat)) return null;
  return {
    number: i.number,
    topic: topic.trim().slice(0, 60),
    format: format as RequestFormat,
    making: i.labels.some((l) => l.name === MAKING_LABEL),
  };
}

export function doneComment(releaseUrl: string): string {
  return `다 만들었어요 🎬 앱의 릴스 화면에서 보고 저장할 수 있어요.\n\n${releaseUrl}\n`;
}
