import { useEffect, useRef, useCallback } from 'react';

export function Outcome({ outcome, victoryText, onReset, onUndo, onNext, onClose }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const trapFocus = useCallback((e) => {
    if (e.key !== 'Tab') return;
    const focusable = dialogRef.current?.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    if (!focusable?.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }, []);

  if (!outcome) return null;
  const isWin = outcome.type === 'win';

  return (
    <div className="outcome-overlay" onKeyDown={trapFocus}>
      <div
        ref={dialogRef}
        className={`outcome-box${isWin ? '' : ' lose'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="outcome-title"
      >
        <button ref={closeRef} className="outcome-close" onClick={onClose} aria-label="Close">✕</button>
        <div id="outcome-title" className="outcome-title">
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
      </div>
    </div>
  );
}
