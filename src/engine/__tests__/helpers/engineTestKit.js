import { createLevel, Thread } from '../../definitions.js';
import {
  checkVictoryState,
  createLevelModel,
  getPublicState,
} from '../../runtime.js';
import {
  createEmptyEngineSession,
  EngineActionType,
  reduceEngineSession,
} from '../../actions.js';

export const makeLevelModel = (threads, variables = []) =>
  createLevelModel(createLevel({
    id: 'test',
    name: 'Test',
    description: '',
    victoryText: '',
    threads,
    variables,
  }));

export const makeSession = (threads, variables = []) => {
  const levelModel = makeLevelModel(threads, variables);
  let session = reduceEngineSession(
    createEmptyEngineSession(),
    { type: EngineActionType.LOAD_LEVEL, levelModel }
  );

  return {
    levelModel,
    getRawState: () => session.present,
    getState: () => getPublicState(levelModel, session.present),
    checkVictory: () => checkVictoryState(levelModel, session.present),
    step: (tid) => {
      session = reduceEngineSession(session, {
        type: EngineActionType.STEP,
        tid,
        levelModel,
      });
    },
    expand: (tid) => {
      session = reduceEngineSession(session, {
        type: EngineActionType.EXPAND,
        tid,
        levelModel,
      });
    },
    undo: () => {
      session = reduceEngineSession(session, {
        type: EngineActionType.UNDO,
        levelModel,
      });
    },
    reset: () => {
      session = reduceEngineSession(session, {
        type: EngineActionType.RESET,
        levelModel,
      });
    },
  };
};

export { createLevel, Thread };
