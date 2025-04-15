import { advance } from './instructions.js';

const clonePlain = (value) => {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

const cloneVar = (v) => clonePlain(v);

const cloneVars = (vars) =>
  Object.fromEntries(
    Object.entries(vars).map(([name, value]) => [name, cloneVar(value)])
  );

const cloneThread = (ts) => ({
  ...ts,
  pc: [ts.pc[0], ts.pc[1]],
});

const cloneState = (state) => ({
  threads: state.threads.map(cloneThread),
  vars: cloneVars(state.vars),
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

const initVars = (variables) =>
  Object.fromEntries(
    variables.map((v) => [v.name, cloneVar(v)])
  );

export const createLevelModel = (level) => ({
  level,
  programs: level.threads.map((t) => t.instructions),
});

export const createInitialState = (levelModel) => ({
  threads: levelModel.level.threads.map((t, i) => initThreadState(t, i)),
  vars: initVars(levelModel.level.variables),
  outcome: null,
});

const getThreadProgram = (levelModel, tid) => levelModel.programs[tid] || [];

export const getThreadSubSteps = (levelModel, state, tid) => {
  const ts = state.threads[tid];
  if (!ts?.expanded) return null;

  const program = getThreadProgram(levelModel, tid);
  const instr = program[ts.pc[0]];
  if (!instr?.expandable || !instr.expand) return null;

  return instr.expand();
};

export const getPublicState = (levelModel, state) => ({
  ...state,
  threads: state.threads.map((ts, i) => ({
    ...ts,
    program: levelModel.programs[i],
    subSteps: getThreadSubSteps(levelModel, state, i),
    done: ts.pc[0] >= levelModel.programs[i].length,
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
  const ts = state.threads[tid];
  const program = levelModel.programs[tid];
  if (!ts || !program) return false;
  return ts.pc[0] < program.length;
};

export const canRecordExpand = (levelModel, state, tid) => {
  if (state.outcome) return false;
  const ts = state.threads[tid];
  const program = levelModel.programs[tid];
  if (!ts || !program || ts.expanded) return false;
  const instr = program[ts.pc[0]];
  return Boolean(instr?.expandable);
};

export const stepState = (levelModel, prevState, tid) => {
  if (!canRecordStep(levelModel, prevState, tid)) return prevState;

  const tsPrev = prevState.threads[tid];
  const nextState = cloneState(prevState);
  const ts = nextState.threads[tid];
  const program = getThreadProgram(levelModel, tid);
  const ctx = makeCtx(nextState);

  if (tsPrev.expanded) {
    const subSteps = getThreadSubSteps(levelModel, nextState, tid);
    if (!subSteps) return prevState;

    const sub = subSteps[ts.pc[1]];
    if (!sub) return prevState;
    if (sub.isBlocking && sub.isBlocking(ts, nextState.vars)) return prevState;

    sub.exec(ts, nextState.vars, ctx);
    return nextState;
  }

  const instr = program[ts.pc[0]];
  if (!instr) return prevState;
  if (instr.isBlocking && instr.isBlocking(ts, nextState.vars)) return prevState;

  instr.exec(ts, nextState.vars, program, ctx);
  return nextState;
};

export const expandState = (levelModel, prevState, tid) => {
  if (!canRecordExpand(levelModel, prevState, tid)) return prevState;

  const nextState = cloneState(prevState);
  const ts = nextState.threads[tid];
  const program = getThreadProgram(levelModel, tid);
  const instr = program[ts.pc[0]];
  if (!instr?.expandable || !instr.expand) return prevState;

  const subSteps = instr.expand();
  ts.expanded = true;
  ts.subStepCount = subSteps.length;
  ts.pc[1] = 0;

  return nextState;
};

const isThreadBlocked = (levelModel, state, ts, tid) => {
  if (ts.pc[0] >= levelModel.programs[tid].length) return false;

  if (ts.expanded) {
    const subSteps = getThreadSubSteps(levelModel, state, tid);
    const sub = subSteps?.[ts.pc[1]];
    return Boolean(sub?.isBlocking?.(ts, state.vars));
  }

  const instr = levelModel.programs[tid][ts.pc[0]];
  return Boolean(instr?.isBlocking?.(ts, state.vars));
};

export const checkVictoryState = (levelModel, state) => {
  if (state.outcome) return state.outcome;

  const atCritSec = state.threads.filter((ts, i) => {
    if (ts.expanded || ts.pc[0] >= levelModel.programs[i].length) return false;
    return levelModel.programs[i][ts.pc[0]]?.type === 'ProtectedRegion';
  });
  if (atCritSec.length >= 2) {
    return {
      type: 'win',
      reason: 'Two threads reached a protected region simultaneously. Race condition triggered!',
    };
  }

  const active = state.threads.filter((ts, i) => ts.pc[0] < levelModel.programs[i].length);
  if (active.length > 0 && active.every((ts) => isThreadBlocked(levelModel, state, ts, ts.id))) {
    return {
      type: 'win',
      reason: 'Deadlock! All threads are permanently blocked.',
    };
  }

  const allDone = state.threads.every((ts, i) => ts.pc[0] >= levelModel.programs[i].length);
  if (allDone && state.threads.length > 0) {
    return {
      type: 'lose',
      reason: 'All threads finished without triggering a bug.',
    };
  }

  return null;
};
