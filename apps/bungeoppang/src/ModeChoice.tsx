import { useEffect, useRef } from 'react';

/**
 * Asked once on a phone the game could not recognise: fold the phone to bake (book-style
 * foldables), or use the lid buttons (every phone). Can be changed later in 기록 → 설정.
 */
export function ModeChoice({ onChoose }: { onChoose: (fold: boolean) => void }) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div className="sheet-backdrop">
      <div className="sheet mode" role="dialog" aria-modal="true" aria-label="어떻게 구울까요?">
        <h2 className="mode__title">어떻게 구울까요?</h2>
        <p className="mode__lead">나중에 기록 → 설정에서 바꿀 수 있어요</p>
        <div className="mode__options">
          <button
            ref={first}
            type="button"
            className="mode__option"
            onClick={() => onChoose(false)}
          >
            <svg viewBox="0 0 48 48" aria-hidden>
              <rect x="12" y="4" width="24" height="40" rx="5" className="mode__phone" />
              <rect x="17" y="30" width="14" height="7" rx="3.5" className="mode__dot" />
            </svg>
            <strong>버튼으로 굽기</strong>
            <span>어떤 폰이든 돼요. 뚜껑을 버튼으로 닫고 열어요</span>
          </button>
          <button type="button" className="mode__option" onClick={() => onChoose(true)}>
            <svg viewBox="0 0 48 48" aria-hidden>
              <rect x="4" y="8" width="19" height="32" rx="4" className="mode__phone" />
              <rect x="25" y="8" width="19" height="32" rx="4" className="mode__phone" />
              <path d="M24 6v36" className="mode__fold" />
            </svg>
            <strong>폰을 접어서 굽기</strong>
            <span>폴더블 폰이라면! 접으면 뚜껑이 닫히고, 펴면 열려요</span>
          </button>
        </div>
      </div>
    </div>
  );
}
