import { useState, useCallback, useEffect } from 'react';
import { useEngine } from './hooks/useEngine.js';
import { useProgress } from './hooks/useProgress.js';
import { useTheme } from './hooks/useTheme.js';
import { T1, T2, T3, T4 } from './levels/tutorial.js';
import { U1 } from './levels/unsync.js';
import { L1, L2, L3 } from './levels/locks.js';
import { ThreadPanel } from './components/ThreadPanel.jsx';
import { SharedMemoryPanel } from './components/SharedMemoryPanel.jsx';
import { Outcome } from './components/Outcome.jsx';
import { LevelSelect } from './components/LevelSelect.jsx';
import { Briefing } from './components/Briefing.jsx';
import { Interlude } from './components/Interlude.jsx';

const CAMPAIGN = [
  {
    name: '1 — Torn Operations',
    description: 'Learn to schedule threads and exploit non-atomic operations.',
    levels: [T1, T2, T3, T4],
  },
  {
    name: '2 — Temporary Ordering',
    description: 'Algorithms that almost work. Find the interleaving that breaks them.',
    levels: [U1],
  },
  {
    name: '3 — Locks & Deadlocks',
    description: 'Mutual exclusion protects data. But who protects the locks?',
    levels: [L1, L2, L3],
  },
];

const ALL_LEVELS = CAMPAIGN.flatMap((ch) => ch.levels);

function getLevelFromUrl() {
  const id = new URLSearchParams(window.location.search).get('level');
  return ALL_LEVELS.find((l) => l.id === id) ?? null;
}

function setLevelInUrl(id) {
  const url = id ? `/play?level=${encodeURIComponent(id)}` : '/';
  window.history.pushState(null, '', url);
}

export default function App() {
  const [level, setLevel] = useState(getLevelFromUrl);
  const [outcomeOpen, setOutcomeOpen] = useState(true);

  useEffect(() => {
    const onPopState = () => {
      setLevel(getLevelFromUrl());
      setOutcomeOpen(true);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const {
    state,
    threadMetaById,
    victory,
    step,
    expand,
    undo,
    reset,
  } = useEngine(level);

  const { solvedSet, markSolved, resetProgress } = useProgress();
  const { theme, toggle: toggleTheme } = useTheme();

  useEffect(() => {
    if (victory?.type === 'win' && level) markSolved(level.id);
  }, [victory, level, markSolved]);

  useEffect(() => {
    if (level?.type === 'interlude') markSolved(level.id);
  }, [level, markSolved]);

  const handleSelect = (lvl) => {
    setLevelInUrl(lvl.id);
    setLevel(lvl);
    setOutcomeOpen(true);
  };

  const handleBack = () => {
    setLevelInUrl(null);
    setLevel(null);
    setOutcomeOpen(true);
  };

  const handleReset = useCallback(() => { reset(); setOutcomeOpen(true); }, [reset]);
  const handleUndo = useCallback(() => { undo(); setOutcomeOpen(true); }, [undo]);

  useEffect(() => {
    if (!level || !state) return;
    const onKeyDown = (e) => {
      if (e.code === 'KeyZ' && !e.metaKey && !e.ctrlKey) { handleUndo(); return; }
      if (e.code === 'KeyR' && !e.metaKey && !e.ctrlKey) { handleReset(); return; }
      const digit = e.code.match(/^Digit(\d)$/)?.[1];
      if (!digit) return;
      const tid = Number(digit) - 1;
      if (tid < 0 || tid >= state.threads.length) return;
      if (e.shiftKey) expand(tid);
      else step(tid);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [level, state, step, expand, handleUndo, handleReset]);

  const currentIndex = ALL_LEVELS.findIndex((l) => l.id === level?.id);
  const nextLevel = currentIndex >= 0 && currentIndex < ALL_LEVELS.length - 1
    ? ALL_LEVELS[currentIndex + 1]
    : null;

  const handleNext = nextLevel
    ? () => { setLevelInUrl(nextLevel.id); setLevel(nextLevel); }
    : null;

  return (
    <div className="app">
      <header className="app-header">
        <button className="app-title" onClick={handleBack} aria-label="Back to level select">
          THREAD TANGLES
        </button>
        {level
          ? <span className="app-subtitle text-amber">{level.name}</span>
          : <span className="app-subtitle">a concurrency puzzle game</span>
        }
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

        {level && !level.type && state && (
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
                onReset={handleReset}
                onUndo={handleUndo}
                onNext={victory.type === 'win' ? handleNext : null}
                onClose={() => setOutcomeOpen(false)}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
