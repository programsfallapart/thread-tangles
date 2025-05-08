import {
  canRecordExpand,
  canRecordStep,
  getThreadSubSteps,
} from './core.js';

const isThreadDone = (levelModel, threadState, tid) =>
  threadState.pc[0] >= levelModel.programs[tid].length;

const getThreadBlockingReason = (levelModel, state, threadState, tid) => {
  if (isThreadDone(levelModel, threadState, tid)) return false;

  if (threadState.expanded) {
    const subSteps = getThreadSubSteps(levelModel, state, tid);
    const sub = subSteps?.[threadState.pc[1]];
    return sub?.isBlocking?.(threadState, state.memory) || false;
  }

  const instr = levelModel.programs[tid][threadState.pc[0]];
  return instr?.isBlocking?.(threadState, state.memory) || false;
};

export const selectThreadActionAvailability = (levelModel, state, tid) => {
  const threadState = state.threads[tid];
  if (!threadState || !levelModel.programs[tid]) {
    return {
      canStep: false,
      canStepInstruction: false,
      canStepSubStep: false,
      canExpand: false,
    };
  }

  const canStep = canRecordStep(levelModel, state, tid);
  return {
    canStep,
    canStepInstruction: canStep && !threadState.expanded,
    canStepSubStep: canStep && threadState.expanded,
    canExpand: canRecordExpand(levelModel, state, tid),
  };
};

export const selectThreadStatus = (levelModel, state, tid) => {
  const threadState = state.threads[tid];
  if (!threadState || !levelModel.programs[tid]) {
    return {
      done: true,
      blocked: false,
      blockingReason: false,
      statusLabel: 'done',
    };
  }

  const done = isThreadDone(levelModel, threadState, tid);
  const blockingReason = done
    ? false
    : getThreadBlockingReason(levelModel, state, threadState, tid);
  const blocked = Boolean(blockingReason);
  const statusLabel = done
    ? 'done'
    : blocked
      ? 'blocked'
      : 'ready';

  return {
    done,
    blocked,
    blockingReason,
    statusLabel,
  };
};
