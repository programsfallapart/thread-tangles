export function Outcome({ outcome, onReset, onUndo, onNext, onClose }) {
  if (!outcome) return null;
  const isWin = outcome.type === 'win';

  return (
    <div className="outcome-overlay">
      <div className={`outcome-box${isWin ? '' : ' lose'}`}>
        <button className="outcome-close" onClick={onClose}>✕</button>
        <div className="outcome-title">
          {isWin ? '// RACE TRIGGERED' : '// SAFE EXIT'}
        </div>
        <p className="outcome-reason">{outcome.reason}</p>
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <button className="btn-undo" onClick={onUndo}>
            Undo Last Step
          </button>
          <button className="btn-reset" onClick={onReset}>
            Reset Level
          </button>
          {onNext && (
            <button className="btn-next" onClick={onNext}>Next Level →</button>
          )}
        </div>
      </div>
    </div>
  );
}
