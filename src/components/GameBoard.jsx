import { useState, useCallback } from 'react';
import { ThreadPanel } from './ThreadPanel.jsx';
import { SharedMemoryPanel } from './SharedMemoryPanel.jsx';
import { Outcome } from './Outcome.jsx';
import { Briefing } from './Briefing.jsx';

export function GameBoard({ level, state, threadMetaById, victory, step, expand, onUndo, onReset, onNext }) {
  const [outcomeOpen, setOutcomeOpen] = useState(true);

  const handleUndo = useCallback(() => { onUndo(); setOutcomeOpen(true); }, [onUndo]);
  const handleReset = useCallback(() => { onReset(); setOutcomeOpen(true); }, [onReset]);
  const handleClose = useCallback(() => setOutcomeOpen(false), []);

  return (
    <>
      <SharedMemoryPanel memory={state.memory} />
      <div className="thread-grid">
        {state.threads.map((ts) => (
          <ThreadPanel
            key={ts.id}
            thread={ts}
            threadMeta={threadMetaById[ts.id]}
            onStep={step}
            onExpand={expand}
            victory={victory}
          />
        ))}
      </div>
      <div className="thread-controls">
        <button className="btn-undo" onClick={handleUndo}>Undo</button>
        <button className="btn-reset" onClick={handleReset}>Reset</button>
      </div>
      {level.briefing && <Briefing text={level.briefing} />}
      {victory && outcomeOpen && (
        <Outcome
          outcome={victory}
          victoryText={victory.type === 'win' ? level.victoryText : null}
          onReset={handleReset}
          onUndo={handleUndo}
          onNext={victory.type === 'win' ? onNext : null}
          onClose={handleClose}
        />
      )}
    </>
  );
}
