import { useState, useCallback, useEffect, useMemo, useReducer } from 'react';
import {
  checkVictoryState,
  createLevelModel,
  getPublicState,
} from './engine/core.js';
import {
  selectThreadActionAvailability,
  selectThreadStatus,
} from './engine/selectors.js';
import {
  createEmptyEngineSession,
  EngineActionType,
  reduceEngineSession,
} from './engine/actions.js';
import { T1 } from './levels/tutorial.js';
import { U1, U2, U3 } from './levels/unsync.js';
import { L1, L2, L3 } from './levels/locks.js';
import { ThreadPanel } from './components/ThreadPanel.jsx';
import { SharedMemoryPanel } from './components/SharedMemoryPanel.jsx';
import { Outcome } from './components/Outcome.jsx';
import { LevelSelect } from './components/LevelSelect.jsx';
import { Briefing } from './components/Briefing.jsx';

const CAMPAIGN = [
  {
    name: '1 — Boot Sequence',
    description: 'Learn to schedule threads and trigger race conditions.',
    levels: [T1],
  },
  {
    name: '2 — Shared State',
    description: 'Exploit non-atomic operations on shared variables.',
    levels: [U1, U2, U3],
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

function useImmediateEngine(level) {
  const levelModel = useMemo(
    () => (level ? createLevelModel(level) : null),
    [level]
  );
  const [session, dispatch] = useReducer(reduceEngineSession, undefined, createEmptyEngineSession);

  useEffect(() => {
    dispatch({ type: EngineActionType.LOAD_LEVEL, levelModel });
  }, [levelModel]);

  const step = useCallback((tid) => {
    dispatch({ type: EngineActionType.STEP, tid, levelModel });
  }, [levelModel]);

  const expand = useCallback((tid) => {
    dispatch({ type: EngineActionType.EXPAND, tid, levelModel });
  }, [levelModel]);

  const undo = useCallback(() => {
    dispatch({ type: EngineActionType.UNDO, levelModel });
  }, [levelModel]);

  const reset = useCallback(() => {
    dispatch({ type: EngineActionType.RESET, levelModel });
  }, [levelModel]);

  const state = levelModel && session.present
    ? getPublicState(levelModel, session.present)
    : null;
  const threadMetaById = levelModel && session.present
    ? Object.fromEntries(
      session.present.threads.map((threadState) => [
        threadState.id,
        {
          actions: selectThreadActionAvailability(levelModel, session.present, threadState.id),
          status: selectThreadStatus(levelModel, session.present, threadState.id),
        },
      ])
    )
    : null;
  const victory = levelModel && session.present
    ? checkVictoryState(levelModel, session.present)
    : null;

  return { state, threadMetaById, victory, step, expand, undo, reset };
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
  } = useImmediateEngine(level);

  const handleSelect = useCallback((lvl) => {
    setLevelInUrl(lvl.id);
    setLevel(lvl);
    setOutcomeOpen(true);
  }, []);

  const handleBack = useCallback(() => {
    setLevelInUrl(null);
    setLevel(null);
    setOutcomeOpen(true);
  }, []);

  const handleReset = useCallback(() => { reset(); setOutcomeOpen(true); }, [reset]);
  const handleUndo = useCallback(() => { undo(); setOutcomeOpen(true); }, [undo]);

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
        <span className="app-title" onClick={handleBack} style={{ cursor: level ? 'pointer' : 'default' }}>
          THREAD TANGLES
        </span>
        {level
          ? <span className="app-subtitle text-amber">{level.name}</span>
          : <span className="app-subtitle">a concurrency puzzle game</span>
        }
        <span style={{ flex: 1 }} />
        {level && (
          <button onClick={handleBack}>← levels</button>
        )}
      </header>

      <main className="app-body">
        {!level && (
          <LevelSelect campaign={CAMPAIGN} onSelect={handleSelect} />
        )}

        {level && state && (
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
                onNext={victory.type === 'win' && handleNext}
                onClose={() => setOutcomeOpen(false)}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
