import { m } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { TASK_KINDS, TASK_TITLE_MAX, type NewTask, type TaskKind } from '../shared/tasks.ts';
import type { IssueStatus } from '../shared/types.ts';
import { STATUS_LABEL } from './tickets.tsx';
import { useDraft, type SendState } from './trips-draft.ts';
import { spring } from './ui.tsx';

/** Dashboard to-dos (#11): add a one-line to-do, move one between columns. */

export async function addTask(task: NewTask): Promise<void> {
  const res = await fetch('/api/tasks', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(task),
  });
  if (!res.ok) throw new Error(String(res.status));
}

export async function moveTask(number: number, status: IssueStatus): Promise<void> {
  const res = await fetch(`/api/tasks/${number}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error(String(res.status));
}

/** Where the to-do being typed is kept until it is added (#746). */
export const TASK_DRAFT = 'hq:task';

const KINDS = Object.keys(TASK_KINDS) as TaskKind[];

export function TaskForm({
  titleId,
  state,
  onAdd,
  onDone,
}: {
  titleId: string;
  state: SendState;
  /** Resolves to whether it was added. */
  onAdd: (task: NewTask) => Promise<boolean>;
  onDone: () => void;
}) {
  const [{ title, kind }, setTask, clearTask] = useDraft<NewTask>(TASK_DRAFT, {
    title: '',
    kind: 'feat',
  });
  const empty = title.trim() === '';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (empty || state === 'sending') return;
    if (!(await onAdd({ title: title.trim(), kind }))) return;
    clearTask();
    navigator.vibrate?.(10);
    onDone();
  };

  return (
    <form className="task-form" onSubmit={(e) => void submit(e)}>
      <h2 id={titleId} className="task-form__title">
        할 일 추가
      </h2>
      <input
        aria-label="할 일"
        value={title}
        maxLength={TASK_TITLE_MAX}
        placeholder="예: 여행 후보를 지도에 핀으로"
        enterKeyHint="done"
        onChange={(e) => setTask((t) => ({ ...t, title: e.target.value }))}
      />
      <div className="segments task-form__kinds" role="radiogroup" aria-label="종류">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            className={`segments__item ${kind === k ? 'is-active' : ''}`}
            onClick={() => setTask((t) => ({ ...t, kind: k }))}
          >
            {kind === k && (
              <m.span layoutId="task-kind-pill" className="segments__pill" transition={spring} />
            )}
            <span className="segments__text">{TASK_KINDS[k]}</span>
          </button>
        ))}
      </div>
      <p className="task-form__hint">
        이슈로 만들어 보드 "할 일"에 올려요. Claude가 차례로 맡아요.
      </p>
      {state === 'failed' && (
        <p className="task-form__error" role="alert">
          추가하지 못했어요. 잠시 뒤 다시 눌러 주세요.
        </p>
      )}
      <m.button
        type="submit"
        className="task-form__submit"
        whileTap={{ scale: 0.97 }}
        disabled={empty || state === 'sending'}
      >
        {state === 'sending' ? '추가하는 중…' : '추가'}
      </m.button>
    </form>
  );
}

const ORDER: IssueStatus[] = ['todo', 'in_progress', 'done'];

export function StatusControl({
  status,
  onMove,
}: {
  status: IssueStatus;
  onMove: (status: IssueStatus) => Promise<void>;
}) {
  const [shown, setShown] = useState(status);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const move = async (next: IssueStatus) => {
    if (busy || next === shown) return;
    const before = shown;
    setShown(next); // optimistic: the pill moves right away
    setBusy(true);
    setFailed(false);
    try {
      await onMove(next);
      navigator.vibrate?.(8);
    } catch {
      setShown(before);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="status-control">
      <div className="segments" role="radiogroup" aria-label="상태 바꾸기">
        {ORDER.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={shown === s}
            className={`segments__item ${shown === s ? 'is-active' : ''}`}
            onClick={() => void move(s)}
          >
            {shown === s && (
              <m.span layoutId="status-pill" className="segments__pill" transition={spring} />
            )}
            <span className="segments__text">{STATUS_LABEL[s]}</span>
          </button>
        ))}
      </div>
      {failed && (
        <p className="task-form__error" role="alert">
          상태를 바꾸지 못했어요. 다시 눌러 주세요.
        </p>
      )}
    </div>
  );
}
