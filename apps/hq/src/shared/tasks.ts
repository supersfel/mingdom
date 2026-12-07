import type { IssueStatus } from './types.ts';

/** Adding and moving to-dos from the dashboard (#11). */
export const TASK_KINDS = { feat: '기능', fix: '고칠 것', chore: '기타' } as const;
export type TaskKind = keyof typeof TASK_KINDS;
export interface NewTask {
  title: string;
  kind: TaskKind;
}
export const TASK_TITLE_MAX = 80;
const STATUSES: IssueStatus[] = ['todo', 'in_progress', 'done'];

export function checkNewTask(x: unknown): NewTask | null {
  if (typeof x !== 'object' || x === null) return null;
  const { title, kind = 'feat' } = x as { title?: unknown; kind?: unknown };
  if (typeof title !== 'string' || typeof kind !== 'string') return null;
  const t = title.replace(/\s+/g, ' ').trim();
  if (!t || t.length > TASK_TITLE_MAX || !Object.hasOwn(TASK_KINDS, kind)) return null;
  return { title: t, kind: kind as TaskKind };
}

/** Same shape as .github/ISSUE_TEMPLATE/task.md, so Claude picks it up like any other issue. */
export function newTaskIssue(task: NewTask, now = new Date()) {
  const day = new Date(now.getTime() + 9 * 3_600_000).toISOString().slice(0, 10);
  return {
    title: task.title,
    body: `## 목표\n${task.title}\n\n## 완료 기준\n- [ ] (Claude가 채워요)\n\n## 메모\n대시보드에서 추가 (${day})\n`,
    labels: [`type:${task.kind}`, 'priority:normal'],
  };
}

export function checkStatus(x: unknown): IssueStatus | null {
  const s = (x as { status?: unknown } | null)?.status;
  return STATUSES.includes(s as IssueStatus) ? (s as IssueStatus) : null;
}
