import {
  createInitialState,
  expandState,
  stepInstructionState,
  stepState,
  stepSubStepState,
} from './runtime.js';

export const EngineActionType = Object.freeze({
  LOAD_LEVEL: 'LOAD_LEVEL',
  STEP: 'STEP',
  STEP_INSTRUCTION: 'STEP_INSTRUCTION',
  STEP_SUBSTEP: 'STEP_SUBSTEP',
  EXPAND: 'EXPAND',
  UNDO: 'UNDO',
  RESET: 'RESET',
});

export const createEmptyEngineSession = () => ({
  present: null,
  history: [],
});

const appendHistory = (session, nextPresent) => ({
  present: nextPresent,
  history: [...session.history, session.present],
});

const applyTransition = (session, levelModel, tid, transition) => {
  const nextPresent = transition(levelModel, session.present, tid);
  return nextPresent === session.present
    ? session
    : appendHistory(session, nextPresent);
};

export const reduceEngineSession = (session, action) => {
  switch (action.type) {
    case EngineActionType.LOAD_LEVEL:
      return action.levelModel
        ? { present: createInitialState(action.levelModel), history: [] }
        : createEmptyEngineSession();

    case EngineActionType.STEP: {
      const { levelModel } = action;
      if (!levelModel || !session.present) return session;
      return applyTransition(session, levelModel, action.tid, stepState);
    }

    case EngineActionType.STEP_INSTRUCTION: {
      const { levelModel } = action;
      if (!levelModel || !session.present) return session;
      return applyTransition(session, levelModel, action.tid, stepInstructionState);
    }

    case EngineActionType.STEP_SUBSTEP: {
      const { levelModel } = action;
      if (!levelModel || !session.present) return session;
      return applyTransition(session, levelModel, action.tid, stepSubStepState);
    }

    case EngineActionType.EXPAND: {
      const { levelModel } = action;
      if (!levelModel || !session.present) return session;
      return applyTransition(session, levelModel, action.tid, expandState);
    }

    case EngineActionType.UNDO:
      if (session.history.length === 0) return session;
      return {
        present: session.history[session.history.length - 1],
        history: session.history.slice(0, -1),
      };

    case EngineActionType.RESET: {
      const { levelModel } = action;
      if (!levelModel || !session.present) return session;
      return {
        present: createInitialState(levelModel),
        history: [],
      };
    }

    default:
      return session;
  }
};
