// Hourly check that the automatic work is still going (#444). Run by .github/workflows/watchdog.yml
// with GH_TOKEN (the workflow's own token, issues: write). Opens one `watchdog` issue labelled
// `blocked` when something stopped — hq pushes that to the phone within 5 minutes — and closes it
// again once things are back.
//   GH_TOKEN=… node --experimental-strip-types scripts/watchdog.ts
import { watchdog } from '../src/shared/watchdog.ts';

const REPO = process.env.GITHUB_REPOSITORY ?? 'supersfel/mingdom';
const LOG_ISSUE = 442;
const TITLE = '자동 작업이 멈췄어요 (감시)';
const token = process.env.GH_TOKEN;
if (!token) throw new Error('GH_TOKEN is required');

async function gh<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'mingdom-watchdog',
      ...(init.body ? { 'content-type': 'application/json' } : {}),
    },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`GitHub ${res.status} ${path}`);
  return (res.status === 204 ? null : await res.json()) as T;
}

const [log, comments, releases, open] = await Promise.all([
  gh<{ created_at: string; comments: number }>(`issues/${LOG_ISSUE}`),
  gh<{ created_at: string }[]>(`issues/${LOG_ISSUE}/comments?per_page=100`),
  gh<{ tag_name: string; published_at: string | null }[]>('releases?per_page=30'),
  gh<{ number: number; body: string | null }[]>('issues?state=open&labels=watchdog&per_page=5'),
]);
// More than 100 comments: the newest is on the last page.
let newest = comments.at(-1)?.created_at ?? null;
if (log.comments > 100) {
  const last = await gh<{ created_at: string }[]>(
    `issues/${LOG_ISSUE}/comments?per_page=100&page=${Math.ceil(log.comments / 100)}`,
  );
  newest = last.at(-1)?.created_at ?? newest;
}
const lastReelAt =
  releases
    .filter((r) => r.tag_name.startsWith('reels/') && r.published_at)
    .map((r) => r.published_at!)
    .sort()
    .at(-1) ?? null;

const problems = watchdog({ now: new Date(), lastLogAt: newest ?? log.created_at, lastReelAt });
const alert = open[0];
const body = (p: string[]) =>
  `## 목표\n자동 작업이 멈춘 것 같아요. 확인해 주세요.\n\n${p.map((x) => `- ${x}`).join('\n')}\n\n## 메모\n1시간마다 GitHub Actions(PC와 무관)가 확인해요. 회복되면 이 이슈는 저절로 닫혀요. PC라면 전원·Claude 앱이 켜져 있는지 봐 주세요.\n`;

if (problems.length && !alert) {
  const made = await gh<{ number: number }>('issues', {
    method: 'POST',
    body: JSON.stringify({
      title: TITLE,
      body: body(problems),
      labels: ['watchdog', 'blocked', 'priority:high', 'area:repo', 'type:fix'],
    }),
  });
  console.log(`opened #${made.number}: ${problems.join(' / ')}`);
} else if (problems.length && alert) {
  if (alert.body !== body(problems))
    await gh(`issues/${alert.number}`, {
      method: 'PATCH',
      body: JSON.stringify({ body: body(problems) }),
    });
  console.log(`still stopped (#${alert.number})`);
} else if (alert) {
  await gh(`issues/${alert.number}/comments`, {
    method: 'POST',
    body: JSON.stringify({ body: '다시 돌아가고 있어요. 저절로 닫아요.' }),
  });
  await gh(`issues/${alert.number}`, {
    method: 'PATCH',
    body: JSON.stringify({ state: 'closed', state_reason: 'completed' }),
  });
  console.log(`recovered, closed #${alert.number}`);
} else {
  console.log('ok');
}
