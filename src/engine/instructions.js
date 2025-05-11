export const getJumpTarget = (compiledProgram, jumpKind, index, instructionType, name) => {
  const target = compiledProgram?.[jumpKind]?.[index];
  if (!Number.isInteger(target)) {
    throw new Error(
      `[runtime:${instructionType}:${name ?? '?'}:${index}] Missing compiled jump target for "${jumpKind}".`
    );
  }
  return target;
};

export const advance = (threadState) => {
  if (threadState.expanded) {
    threadState.pc[1]++;
    if (threadState.pc[1] >= threadState.subStepCount) {
      threadState.expanded = false;
      threadState.subStepCount = 0;
      threadState.pc = [threadState.pc[0] + 1, 0];
    }
  } else {
    threadState.pc = [threadState.pc[0] + 1, 0];
  }
};

export const jumpTo = (threadState, line) => {
  threadState.pc = [line, 0];
  threadState.expanded = false;
  threadState.subStepCount = 0;
};

export const Noop = () => ({
  type: 'Noop',
  label: ';',
  expandable: false,
  isBlocking: null,
  exec: (threadState) => { advance(threadState); },
});

export const Flavor = (text) => ({
  type: 'Flavor',
  label: `${text};`,
  expandable: false,
  isBlocking: null,
  exec: (threadState) => { advance(threadState); },
});

export const ProtectedRegion = () => ({
  type: 'ProtectedRegion',
  label: 'protected_region();',
  expandable: false,
  isBlocking: null,
  exec: (threadState) => { advance(threadState); },
});

export const Failure = (label, reason) => ({
  type: 'Failure',
  label,
  expandable: false,
  isBlocking: null,
  exec: (_threadState, _memoryVars, _prog, ctx) => {
    ctx.setOutcome('win', reason);
  },
});

export const If = (expression, name) => ({
  type: 'If',
  name,
  expression,
  label: `if (${expression.label}) {`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, _program, _ctx, compiledProgram) => {
    if (expression.evaluate(threadState, memoryVars)) {
      advance(threadState);
    } else {
      const jumpTarget = getJumpTarget(compiledProgram, 'falseJump', threadState.pc[0], 'If', name);
      jumpTo(threadState, jumpTarget);
    }
  },
});

export const EndIf = (name) => ({
  type: 'EndIf',
  name,
  label: '}',
  expandable: false,
  isBlocking: null,
  exec: (threadState) => { advance(threadState); },
});

export const IfLong = (expression, name) => ({
  type: 'IfLong',
  name,
  expression,
  label: `if (${expression.label}) {`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, _program, _ctx, compiledProgram) => {
    if (expression.evaluate(threadState, memoryVars)) {
      advance(threadState);
    } else {
      const jumpTarget = getJumpTarget(compiledProgram, 'falseJump', threadState.pc[0], 'IfLong', name);
      jumpTo(threadState, jumpTarget);
    }
  },
});

export const Else = (name) => ({
  type: 'Else',
  name,
  label: '} else {',
  expandable: false,
  isBlocking: null,
  exec: (threadState, _memoryVars, _program, _ctx, compiledProgram) => {
    const jumpTarget = getJumpTarget(compiledProgram, 'skipElse', threadState.pc[0], 'Else', name);
    jumpTo(threadState, jumpTarget);
  },
});

export const EndIfLong = (name) => ({
  type: 'EndIfLong',
  name,
  label: '}',
  expandable: false,
  isBlocking: null,
  exec: (threadState) => { advance(threadState); },
});

export const While = (expression, name) => ({
  type: 'While',
  name,
  expression,
  label: `while (${expression.label}) {`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, _program, _ctx, compiledProgram) => {
    if (expression.evaluate(threadState, memoryVars)) {
      advance(threadState);
    } else {
      const jumpTarget = getJumpTarget(compiledProgram, 'falseJump', threadState.pc[0], 'While', name);
      jumpTo(threadState, jumpTarget);
    }
  },
});

export const EndWhile = (name) => ({
  type: 'EndWhile',
  name,
  label: '}',
  expandable: false,
  isBlocking: null,
  exec: (threadState, _memoryVars, _program, _ctx, compiledProgram) => {
    const jumpTarget = getJumpTarget(compiledProgram, 'backJump', threadState.pc[0], 'EndWhile', name);
    jumpTo(threadState, jumpTarget);
  },
});

export const Loop = (name) => ({
  type: 'Loop',
  name,
  label: 'loop {',
  expandable: false,
  isBlocking: null,
  exec: (threadState) => { advance(threadState); },
});

export const EndLoop = (name) => ({
  type: 'EndLoop',
  name,
  label: '}',
  expandable: false,
  isBlocking: null,
  exec: (threadState, _memoryVars, _program, _ctx, compiledProgram) => {
    const jumpTarget = getJumpTarget(compiledProgram, 'backJump', threadState.pc[0], 'EndLoop', name);
    jumpTo(threadState, jumpTarget);
  },
});

export const Assign = (varName, expression) => ({
  type: 'Assign',
  varName,
  expression,
  label: `${varName} = ${expression.label};`,
  expandable: true,
  isBlocking: null,
  expand: () => [
    {
      label: `temp = ${expression.label}`,
      isBlocking: null,
      exec: (threadState, memoryVars) => {
        threadState.temp = expression.evaluate(threadState, memoryVars);
        advance(threadState);
      },
    },
    {
      label: `${varName} = temp`,
      isBlocking: null,
      exec: (threadState, memoryVars) => {
        memoryVars[varName].value = threadState.temp;
        advance(threadState);
      },
    },
  ],
  exec: (threadState, memoryVars) => {
    memoryVars[varName].value = expression.evaluate(threadState, memoryVars);
    advance(threadState);
  },
});

export const Inc = (varName) => ({
  type: 'Inc',
  varName,
  label: `${varName}++;`,
  expandable: true,
  isBlocking: null,
  expand: () => [
    {
      label: `temp = ${varName} + 1`,
      isBlocking: null,
      exec: (threadState, memoryVars) => {
        threadState.temp = memoryVars[varName].value + 1;
        advance(threadState);
      },
    },
    {
      label: `${varName} = temp`,
      isBlocking: null,
      exec: (threadState, memoryVars) => {
        memoryVars[varName].value = threadState.temp;
        advance(threadState);
      },
    },
  ],
  exec: (threadState, memoryVars) => {
    memoryVars[varName].value++;
    advance(threadState);
  },
});

export const AtomicInc = (varName) => ({
  type: 'AtomicInc',
  varName,
  label: `Interlocked.Increment(ref ${varName});`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars) => {
    memoryVars[varName].value++;
    advance(threadState);
  },
});

const tryAcquireLock = (threadState, memoryVars, lockName) => {
  const lock = memoryVars[lockName];
  if (!lock) return false;

  if (lock.lastLockedByThread !== null && lock.lastLockedByThread !== threadState.id) {
    return false;
  }

  lock.lastLockedByThread = threadState.id;
  lock.lockCount = (lock.lockCount > 0 ? lock.lockCount : 0) + 1;
  return true;
};

export const Lock = (lockName) => ({
  type: 'Lock',
  lockName,
  label: `lock(${lockName});`,
  expandable: false,
  isBlocking: (threadState, memoryVars) => {
    const m = memoryVars[lockName];
    if (m.lastLockedByThread !== null && m.lastLockedByThread !== threadState.id) {
      return `Waiting for thread ${m.lastLockedByThread + 1} to unlock ${lockName}.`;
    }
    return false;
  },
  exec: (threadState, memoryVars) => {
    tryAcquireLock(threadState, memoryVars, lockName);
    advance(threadState);
  },
});

export const Unlock = (lockName) => ({
  type: 'Unlock',
  lockName,
  label: `unlock(${lockName});`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, _prog, ctx) => {
    const m = memoryVars[lockName];
    if (m.lastLockedByThread !== threadState.id) {
      ctx.setOutcome(
        'win',
        `SynchronizationLockException: thread ${threadState.id + 1} released a lock it did not own.`
      );
      advance(threadState);
      return;
    }
    m.lockCount--;
    if (m.lockCount <= 0) {
      m.lastLockedByThread = null;
    }
    advance(threadState);
  },
});

export const IfTryLock = (lockName, name) => ({
  type: 'IfTryLock',
  name,
  lockName,
  label: `if (tryLock(${lockName})) {`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, _program, _ctx, compiledProgram) => {
    if (tryAcquireLock(threadState, memoryVars, lockName)) {
      advance(threadState);
    } else {
      const jumpTarget = getJumpTarget(compiledProgram, 'falseJump', threadState.pc[0], 'IfTryLock', name);
      jumpTo(threadState, jumpTarget);
    }
  },
});

export const IfLongTryLock = (lockName, name) => ({
  type: 'IfLongTryLock',
  name,
  lockName,
  label: `if (tryLock(${lockName})) {`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, _program, _ctx, compiledProgram) => {
    if (tryAcquireLock(threadState, memoryVars, lockName)) {
      advance(threadState);
    } else {
      const jumpTarget = getJumpTarget(compiledProgram, 'falseJump', threadState.pc[0], 'IfLongTryLock', name);
      jumpTo(threadState, jumpTarget);
    }
  },
});
