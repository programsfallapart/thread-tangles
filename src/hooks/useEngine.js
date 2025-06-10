import { useCallback, useEffect, useMemo, useReducer } from 'react';
import {
  checkVictoryState,
  createLevelModel,
  getPublicState,
  selectThreadActionAvailability,
  selectThreadStatus,
} from '../engine/runtime.js';
import {
  createEmptyEngineSession,
  EngineActionType,
  reduceEngineSession,
} from '../engine/actions.js';

export function useEngine(level) {
  const levelModel = useMemo(
    () => (level?.type === 'puzzle' ? createLevelModel(level) : null),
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

  const state = useMemo(
    () => (levelModel && session.present ? getPublicState(levelModel, session.present) : null),
    [levelModel, session.present]
  );
  const threadMetaById = useMemo(
    () => (levelModel && session.present
      ? Object.fromEntries(
        session.present.threads.map((threadState) => [
          threadState.id,
          {
            actions: selectThreadActionAvailability(levelModel, session.present, threadState.id),
            status: selectThreadStatus(levelModel, session.present, threadState.id),
          },
        ])
      )
      : null),
    [levelModel, session.present]
  );
  const victory = useMemo(
    () => (levelModel && session.present ? checkVictoryState(levelModel, session.present) : null),
    [levelModel, session.present]
  );

  return { state, threadMetaById, victory, step, expand, undo, reset };
}
