import { createLevel, Thread } from '../../state.js';
import {
  canRecordExpand,
  canRecordStep,
  checkVictoryState,
  createInitialState,
  createLevelModel,
  expandState,
  getPublicState,
  stepState,
} from '../../core.js';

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
  const freshState = () => createInitialState(levelModel);
  let present = freshState();
  const history = [];

  return {
    getRawState: () => present,
    getState: () => getPublicState(levelModel, present),
    checkVictory: () => checkVictoryState(levelModel, present),
    step: (tid) => {
      if (!canRecordStep(levelModel, present, tid)) return;
      history.push(present);
      present = stepState(levelModel, present, tid);
    },
    expand: (tid) => {
      if (!canRecordExpand(levelModel, present, tid)) return;
      history.push(present);
      present = expandState(levelModel, present, tid);
    },
    undo: () => {
      if (history.length === 0) return;
      present = history.pop();
    },
    reset: () => {
      history.length = 0;
      present = freshState();
    },
  };
};

export { createLevel, Thread };
