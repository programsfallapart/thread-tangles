import { advance } from './instructions.js';

export const autoIndent = (instructions) => {
  const openers = new Set(['If', 'IfLong', 'Else', 'While', 'Loop']);
  const closers = new Set(['EndIf', 'EndIfLong', 'Else', 'EndWhile', 'EndLoop']);
  let depth = 0;
  return instructions.map((instr) => {
    if (closers.has(instr.type)) depth = Math.max(0, depth - 1);
    const result = { ...instr, indent: depth };
    if (openers.has(instr.type)) depth++;
    return result;
  });
};

export const Thread = (name, instructions) => ({ name, instructions });

export const createLevel = ({
  id,
  name,
  description,
  briefing,
  victoryText,
  threads,
  variables = [],
}) => ({ id, name, description, briefing, victoryText, threads, variables });

const initVars = (variables) =>
  Object.fromEntries(
    variables.map((v) => [v.name, JSON.parse(JSON.stringify(v))])
  );

const initThreadState = (thread, index) => ({
  id: index,
  name: thread.name || `Thread ${index + 1}`,
  pc: [0, 0],
  expanded: false,
  subStepCount: 0,
  temp: null,
  asleep: false,
});

export const createEngine = (level) => {
  const programs = level.threads.map((t) => t.instructions);

  const freshState = () => ({
    threads: level.threads.map((t, i) => initThreadState(t, i)),
    vars: initVars(level.variables),
    outcome: null,
  });

  let state = freshState();
  const history = [];

  const threadSubSteps = programs.map(() => null);

  const getSubSteps = (tid) => {
    if (!state.threads[tid].expanded) return null;
    if (!threadSubSteps[tid]) {
      const instr = programs[tid][state.threads[tid].pc[0]];
      threadSubSteps[tid] = instr ? instr.expand() : null;
    }
    return threadSubSteps[tid];
  };

  const getState = () => ({
    ...state,
    threads: state.threads.map((ts, i) => ({
      ...ts,
      program: programs[i],
      subSteps: getSubSteps(i),
      done: ts.pc[0] >= programs[i].length,
    })),
  });

  const snapshot = () => JSON.stringify(state);

  const restoreSubSteps = () => {
    state.threads.forEach((ts, i) => {
      if (ts.expanded) {
        const instr = programs[i][ts.pc[0]];
        threadSubSteps[i] = instr ? instr.expand() : null;
      } else {
        threadSubSteps[i] = null;
      }
    });
  };

  const makeCtx = () => ({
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

  const step = (tid) => {
    if (state.outcome) return;
    const ts = state.threads[tid];
    if (!ts || ts.pc[0] >= programs[tid].length) return;

    history.push(snapshot());

    const ctx = makeCtx();

    if (ts.expanded) {
      const subSteps = getSubSteps(tid);
      if (!subSteps) return;
      const sub = subSteps[ts.pc[1]];
      if (!sub) return;
      if (sub.isBlocking && sub.isBlocking(ts, state.vars)) return;
      sub.exec(ts, state.vars, ctx);
    } else {
      const program = programs[tid];
      const instr = program[ts.pc[0]];
      if (!instr) return;
      if (instr.isBlocking && instr.isBlocking(ts, state.vars)) return;
      instr.exec(ts, state.vars, program, ctx);
    }

    if (!ts.expanded) threadSubSteps[tid] = null;
  };

  const expand = (tid) => {
    if (state.outcome) return;
    const ts = state.threads[tid];
    if (!ts || ts.expanded) return;
    const instr = programs[tid][ts.pc[0]];
    if (!instr || !instr.expandable) return;

    history.push(snapshot());

    const subSteps = instr.expand();
    threadSubSteps[tid] = subSteps;
    ts.expanded = true;
    ts.subStepCount = subSteps.length;
    ts.pc[1] = 0;
  };

  const undo = () => {
    if (history.length === 0) return;
    state = JSON.parse(history.pop());
    restoreSubSteps();
  };

  const reset = () => {
    history.length = 0;
    state = freshState();
    threadSubSteps.fill(null);
  };

  const isThreadBlocked = (ts, tid) => {
    if (ts.pc[0] >= programs[tid].length) return false;
    if (ts.expanded) {
      const subSteps = getSubSteps(tid);
      const sub = subSteps?.[ts.pc[1]];
      return Boolean(sub?.isBlocking?.(ts, state.vars));
    }
    const instr = programs[tid][ts.pc[0]];
    return Boolean(instr?.isBlocking?.(ts, state.vars));
  };

  const checkVictory = () => {
    if (state.outcome) return state.outcome;

    const atCritSec = state.threads.filter((ts, i) => {
      if (ts.expanded || ts.pc[0] >= programs[i].length) return false;
      return programs[i][ts.pc[0]]?.type === 'CriticalSection';
    });
    if (atCritSec.length >= 2) {
      return {
        type: 'win',
        reason: 'Two threads reached a protected region simultaneously. Race condition triggered!',
      };
    }

    const active = state.threads.filter((ts, i) => ts.pc[0] < programs[i].length);
    if (active.length > 0 && active.every((ts, _i, arr) => {
      const tid = ts.id;
      return isThreadBlocked(ts, tid);
    })) {
      return {
        type: 'win',
        reason: 'Deadlock! All threads are permanently blocked.',
      };
    }

    const allDone = state.threads.every((ts, i) => ts.pc[0] >= programs[i].length);
    if (allDone && state.threads.length > 0) {
      return {
        type: 'lose',
        reason: 'All threads finished without triggering a bug.',
      };
    }

    return null;
  };

  return { getState, step, expand, undo, reset, checkVictory };
};
