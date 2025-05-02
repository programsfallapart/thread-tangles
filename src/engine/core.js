import { advance } from './instructions.js';
import { compileLevelPrograms } from './compile.js';

const clonePlain = (value) => {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

const cloneVar = (v) => clonePlain(v);

const cloneMemoryVars = (memoryVars) =>
  Object.fromEntries(
    Object.entries(memoryVars).map(([name, value]) => [name, cloneVar(value)])
  );

const cloneThread = (threadState) => ({
  ...threadState,
  pc: [threadState.pc[0], threadState.pc[1]],
});

const cloneState = (state) => ({
  threads: state.threads.map(cloneThread),
  memory: cloneMemoryVars(state.memory),
  outcome: state.outcome ? { ...state.outcome } : null,
});

const initThreadState = (thread, index) => ({
  id: index,
  name: thread.name || `Thread ${index + 1}`,
  pc: [0, 0],
  expanded: false,
  subStepCount: 0,
  temp: null,
  asleep: false,
});

const initMemoryVars = (variables) =>
  Object.fromEntries(
    variables.map((v) => [v.name, cloneVar(v)])
  );

export const createLevelModel = (level) => {
  const programs = level.threads.map((t) => t.instructions);
  const { compiledPrograms, variablesByName } = compileLevelPrograms(level, programs);
  return { level, programs, compiledPrograms, variablesByName };
};

export const createInitialState = (levelModel) => ({
  threads: levelModel.level.threads.map((t, i) => initThreadState(t, i)),
  memory: initMemoryVars(levelModel.level.variables),
  outcome: null,
});

const getThreadProgram = (levelModel, tid) => levelModel.programs[tid] || [];
const getThreadCompiledProgram = (levelModel, tid) => levelModel.compiledPrograms[tid] || null;

export const getThreadSubSteps = (levelModel, state, tid) => {
  const threadState = state.threads[tid];
  if (!threadState?.expanded) return null;

  const program = getThreadProgram(levelModel, tid);
  const instr = program[threadState.pc[0]];
  if (!instr?.expandable || !instr.expand) return null;

  return instr.expand();
};

export const getPublicState = (levelModel, state) => ({
  ...state,
  threads: state.threads.map((threadState, i) => ({
    ...threadState,
    program: levelModel.programs[i],
    subSteps: getThreadSubSteps(levelModel, state, i),
    done: threadState.pc[0] >= levelModel.programs[i].length,
  })),
});

const makeCtx = (state) => ({
  setOutcome: (type, reason) => {
    if (!state.outcome) state.outcome = { type, reason };
  },
  pulseThread: (tid) => {
    if (state.threads[tid]) state.threads[tid].asleep = false;
  },
  advanceThread: (tid) => {
    if (state.threads[tid]) advance(state.threads[tid]);
  },
});

export const canRecordStep = (levelModel, state, tid) => {
  if (state.outcome) return false;
  const threadState = state.threads[tid];
  const program = levelModel.programs[tid];
  if (!threadState || !program) return false;
  return threadState.pc[0] < program.length;
};

const canRecordStepInstruction = (levelModel, state, tid) =>
  canRecordStep(levelModel, state, tid) && !state.threads[tid].expanded;

const canRecordStepSubStep = (levelModel, state, tid) =>
  canRecordStep(levelModel, state, tid) && state.threads[tid].expanded;

export const canRecordExpand = (levelModel, state, tid) => {
  if (state.outcome) return false;
  const threadState = state.threads[tid];
  const program = levelModel.programs[tid];
  if (!threadState || !program || threadState.expanded) return false;
  const instr = program[threadState.pc[0]];
  return Boolean(instr?.expandable);
};

export const stepState = (levelModel, prevState, tid) => {
  if (!canRecordStep(levelModel, prevState, tid)) return prevState;

  return prevState.threads[tid].expanded
    ? stepSubStepState(levelModel, prevState, tid)
    : stepInstructionState(levelModel, prevState, tid);
};

export const stepInstructionState = (levelModel, prevState, tid) => {
  if (!canRecordStepInstruction(levelModel, prevState, tid)) return prevState;

  const nextState = cloneState(prevState);
  const threadState = nextState.threads[tid];
  const program = getThreadProgram(levelModel, tid);
  const compiledProgram = getThreadCompiledProgram(levelModel, tid);
  const ctx = makeCtx(nextState);
  const instr = program[threadState.pc[0]];

  if (!instr) return prevState;
  if (instr.isBlocking && instr.isBlocking(threadState, nextState.memory)) return prevState;

  instr.exec(threadState, nextState.memory, program, ctx, compiledProgram);
  return nextState;
};

export const stepSubStepState = (levelModel, prevState, tid) => {
  if (!canRecordStepSubStep(levelModel, prevState, tid)) return prevState;

  const nextState = cloneState(prevState);
  const threadState = nextState.threads[tid];
  const ctx = makeCtx(nextState);
  const subSteps = getThreadSubSteps(levelModel, nextState, tid);

  if (!subSteps) return prevState;

  const sub = subSteps[threadState.pc[1]];
  if (!sub) return prevState;
  if (sub.isBlocking && sub.isBlocking(threadState, nextState.memory)) return prevState;

  sub.exec(threadState, nextState.memory, ctx);
  return nextState;
};

export const expandState = (levelModel, prevState, tid) => {
  if (!canRecordExpand(levelModel, prevState, tid)) return prevState;

  const nextState = cloneState(prevState);
  const threadState = nextState.threads[tid];
  const program = getThreadProgram(levelModel, tid);
  const instr = program[threadState.pc[0]];
  if (!instr?.expandable || !instr.expand) return prevState;

  const subSteps = instr.expand();
  threadState.expanded = true;
  threadState.subStepCount = subSteps.length;
  threadState.pc[1] = 0;

  return nextState;
};

const isThreadBlocked = (levelModel, state, threadState, tid) => {
  if (threadState.pc[0] >= levelModel.programs[tid].length) return false;

  if (threadState.expanded) {
    const subSteps = getThreadSubSteps(levelModel, state, tid);
    const sub = subSteps?.[threadState.pc[1]];
    return Boolean(sub?.isBlocking?.(threadState, state.memory));
  }

  const instr = levelModel.programs[tid][threadState.pc[0]];
  return Boolean(instr?.isBlocking?.(threadState, state.memory));
};

export const checkVictoryState = (levelModel, state) => {
  if (state.outcome) return state.outcome;

  const atCritSec = state.threads.filter((threadState, i) => {
    if (threadState.expanded || threadState.pc[0] >= levelModel.programs[i].length) return false;
    return levelModel.programs[i][threadState.pc[0]]?.type === 'ProtectedRegion';
  });
  if (atCritSec.length >= 2) {
    return {
      type: 'win',
      reason: 'Two threads reached a protected region simultaneously. Race condition triggered!',
    };
  }

  const active = state.threads.filter((threadState, i) => threadState.pc[0] < levelModel.programs[i].length);
  if (active.length > 0 && active.every((threadState) => isThreadBlocked(levelModel, state, threadState, threadState.id))) {
    return {
      type: 'win',
      reason: 'Deadlock! All threads are permanently blocked.',
    };
  }

  const allDone = state.threads.every((threadState, i) => threadState.pc[0] >= levelModel.programs[i].length);
  if (allDone && state.threads.length > 0) {
    return {
      type: 'lose',
      reason: 'All threads finished without triggering a bug.',
    };
  }

  return null;
};
