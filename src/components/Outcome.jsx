import { useEffect, useRef } from 'react';

export function Outcome({ outcome, victoryText, onReset, onUndo, onNext, onClose }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (!el.open) el.showModal();
  }, []);

  if (!outcome) return null;
  const isWin = outcome.type === 'win';

  return (
    <dialog
      ref={dialogRef}
      className={`outcome-dialog${isWin ? '' : ' lose'}`}
      onClose={onClose}
      onClick={(e) => { if (e.target === dialogRef.current) onClose(); }}
    >
      <button className="outcome-close" onClick={onClose} aria-label="Close">✕</button>
      <div className="outcome-title">
        {isWin ? '// BUG TRIGGERED' : '// SAFE EXIT'}
      </div>
      <p className="outcome-reason">{outcome.reason}</p>
      {victoryText && <p className="outcome-victory-text">{victoryText}</p>}
      <div className="btn-row">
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
    </dialog>
  );
}
