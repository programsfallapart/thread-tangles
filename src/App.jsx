import { useEffect } from 'react';
import { useNavigation } from './hooks/useNavigation.js';
import { CAMPAIGN } from './levels/campaign.js';
import { useEngine } from './hooks/useEngine.js';
import { useProgress } from './hooks/useProgress.js';
import { useTheme } from './hooks/useTheme.js';
import { useKeyboard } from './hooks/useKeyboard.js';
import { LevelSelect } from './components/LevelSelect.jsx';
import { Interlude } from './components/Interlude.jsx';
import { GameBoard } from './components/GameBoard.jsx';

export default function App() {
  const { level, handleSelect, handleBack, handleNext } = useNavigation();
  const { state, threadMetaById, victory, step, expand, undo, reset } = useEngine(level);
  const { solvedSet, markSolved, resetProgress } = useProgress();
  const { theme, toggle: toggleTheme } = useTheme();

  useKeyboard({ state, step, expand, onUndo: undo, onReset: reset });

  useEffect(() => {
    if (victory?.type === 'win' && level) markSolved(level.id);
  }, [victory, level, markSolved]);

  useEffect(() => {
    if (level?.type === 'interlude') markSolved(level.id);
  }, [level, markSolved]);

  return (
    <div className="app">
      <header className="app-header">
        <a className="app-title" href="/" onClick={(e) => { e.preventDefault(); handleBack(); }}>
          THREAD TANGLES
        </a>
        <span className={`app-subtitle${level ? ' text-amber' : ''}`}>
          {level ? level.name : 'a concurrency puzzle game'}
        </span>
        <span className="spacer" />
        <button className="btn-theme" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === 'dark' ? '\u2600' : '\u263E'}
        </button>
        {level && (
          <button onClick={handleBack}>← levels</button>
        )}
      </header>

      <main className="app-body">
        {!level && (
          <LevelSelect
            campaign={CAMPAIGN}
            solvedSet={solvedSet}
            onSelect={handleSelect}
            onResetProgress={resetProgress}
          />
        )}

        {level && level.type === 'interlude' && (
          <Interlude level={level} onNext={handleNext} />
        )}

        {level && level.type === 'puzzle' && state && (
          <GameBoard
            level={level}
            state={state}
            threadMetaById={threadMetaById}
            victory={victory}
            step={step}
            expand={expand}
            onUndo={undo}
            onReset={reset}
            onNext={handleNext}
          />
        )}
      </main>
    </div>
  );
}
