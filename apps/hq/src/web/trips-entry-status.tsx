import { useState } from 'react';
import type { Entry, TripStore } from './trip-store.ts';

/**
 * Where a hand-written entry stands when it is not on the server yet (#475): "이 폰에만 있어요"
 * while it waits, or "저장 못 했어요" with the reason and one tap to send it again. Saved entries
 * show nothing. It never looks saved when it is not.
 */
export function EntryStatus({ entry, store }: { entry: Entry | undefined; store: TripStore }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!entry?.pending) return null;
  const send = async () => {
    setBusy(true);
    setError(await store.retry(entry.id));
    setBusy(false);
  };
  return (
    <span className={`entry-status${entry.failed ? ' is-failed' : ''}`} role="status">
      {entry.failed ? `저장 못 했어요 · ${entry.failed}` : '이 폰에만 있어요 · 연결되면 보낼게요'}
      <button
        type="button"
        className="entry-status__retry"
        disabled={busy}
        onClick={() => void send()}
      >
        {busy ? '보내는 중…' : '다시 보내기'}
      </button>
      {error && !entry.failed && <span className="entry-status__why"> · {error}</span>}
    </span>
  );
}
