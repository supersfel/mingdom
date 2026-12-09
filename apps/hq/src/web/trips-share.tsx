import { useEffect, useState } from 'react';

/**
 * 📤 보내기 (#368): the day's plan as text into the phone's share sheet (KakaoTalk etc.);
 * where there is no share sheet, it is copied instead and says so.
 */
export function ShareDayButton({ text }: { text: () => string }) {
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 2500);
    return () => clearTimeout(t);
  }, [note]);

  const send = async () => {
    const body = text();
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ text: body });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // closed the sheet
      }
    }
    try {
      await navigator.clipboard.writeText(body);
      setNote('복사했어요');
    } catch {
      setNote('복사하지 못했어요');
    }
  };

  return (
    <span className="share-day">
      <button
        type="button"
        className="share-day__button"
        aria-label="이 날 일정 보내기"
        onClick={() => void send()}
      >
        📤 보내기
      </button>
      {note && (
        <span className="share-day__note" role="status">
          {note}
        </span>
      )}
    </span>
  );
}
