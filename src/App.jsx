import { useState, useCallback, useEffect, useMemo, useReducer } from 'react';
import {
  canRecordExpand,
  canRecordStep,
  checkVictoryState,
  createInitialState,
  createLevelModel,
  expandState,
  getPublicState,
  stepState,
} from './engine/core.js';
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

const initialSession = { present: null, history: [] };

function engineSessionReducer(session, action) {
  if (action.type === 'LOAD_LEVEL') {
    return action.levelModel
      ? { present: createInitialState(action.levelModel), history: [] }
      : initialSession;
  }

  const { levelModel } = action;
  if (!levelModel || !session.present) return session;

  if (action.type === 'STEP') {
    if (!canRecordStep(levelModel, session.present, action.tid)) return session;
    return {
      present: stepState(levelModel, session.present, action.tid),
      history: [...session.history, session.present],
    };
  }

  if (action.type === 'EXPAND') {
    if (!canRecordExpand(levelModel, session.present, action.tid)) return session;
    return {
      present: expandState(levelModel, session.present, action.tid),
      history: [...session.history, session.present],
    };
  }

  if (action.type === 'UNDO') {
    if (session.history.length === 0) return session;
    return {
      present: session.history[session.history.length - 1],
      history: session.history.slice(0, -1),
    };
  }

  if (action.type === 'RESET') {
    return {
      present: createInitialState(levelModel),
      history: [],
    };
  }

  return session;
}

function useImmediateEngine(level) {
  const levelModel = useMemo(
    () => (level ? createLevelModel(level) : null),
    [level]
  );
  const [session, dispatch] = useReducer(engineSessionReducer, initialSession);

  useEffect(() => {
    dispatch({ type: 'LOAD_LEVEL', levelModel });
  }, [levelModel]);

  const step = useCallback((tid) => {
    dispatch({ type: 'STEP', tid, levelModel });
  }, [levelModel]);

  const expand = useCallback((tid) => {
    dispatch({ type: 'EXPAND', tid, levelModel });
  }, [levelModel]);

  const undo = useCallback(() => {
    dispatch({ type: 'UNDO', levelModel });
  }, [levelModel]);

  const reset = useCallback(() => {
    dispatch({ type: 'RESET', levelModel });
  }, [levelModel]);

  const state = levelModel && session.present
    ? getPublicState(levelModel, session.present)
    : null;
  const victory = levelModel && session.present
    ? checkVictoryState(levelModel, session.present)
    : null;

  return { state, victory, step, expand, undo, reset };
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
  const { state, victory, step, expand, undo, reset } = useImmediateEngine(level);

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
                  memory={state.memory}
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
