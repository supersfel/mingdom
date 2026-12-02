/** The on-screen lid control: the only way to bake on non-foldable phones, and a simulator. */
export function LidButton({
  closed,
  canDetect,
  disabled,
  onToggle,
}: {
  closed: boolean;
  canDetect: boolean;
  disabled: boolean;
  onToggle: (closed: boolean) => void;
}) {
  return (
    <div className="lid">
      <button
        type="button"
        className={`lid__button ${closed ? 'is-closed' : ''}`}
        disabled={disabled}
        onClick={() => onToggle(!closed)}
      >
        {closed ? '뚜껑 열기' : '뚜껑 닫기'}
      </button>
      {canDetect && !closed && <p className="lid__hint">폰을 접으면 뚜껑이 닫혀요</p>}
    </div>
  );
}
