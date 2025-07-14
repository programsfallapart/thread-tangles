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

export const Create = (varName) => ({
  type: 'Create',
  varName,
  label: `${varName} = new ???();`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars) => {
    memoryVars[varName].value = 1;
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

const releaseLock = (memoryVars, lockName) => {
  const m = memoryVars[lockName];
  m.lockCount--;
  if (m.lockCount <= 0) {
    m.lastLockedByThread = null;
  }
};

export const tryAcquireLock = (threadState, memoryVars, lockName) => {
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
    releaseLock(memoryVars, lockName);
    advance(threadState);
  },
});

export const ListGet = (listName, indexVarName) => ({
  type: 'ListGet',
  listName,
  indexVarName,
  label: `${listName}.get(${indexVarName});`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, _prog, ctx) => {
    const idx = memoryVars[indexVarName].value;
    const size = memoryVars[listName].value;
    if (idx < 0 || idx >= size) {
      ctx.setOutcome('win', `IndexOutOfBoundsException: index ${idx} is out of bounds (size ${size}).`);
      return;
    }
    advance(threadState);
  },
});

export const ListRemoveLast = (listName) => ({
  type: 'ListRemoveLast',
  listName,
  label: `${listName}.removeLast();`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars) => {
    memoryVars[listName].value--;
    advance(threadState);
  },
});

export const Dequeue = (queueName) => ({
  type: 'Dequeue',
  queueName,
  label: `${queueName}.dequeue();`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, _prog, ctx) => {
    const q = memoryVars[queueName];
    if (q.value <= 0) {
      ctx.setOutcome('win', `InvalidOperationException: dequeue from empty ${queueName}.`);
      return;
    }
    q.value--;
    advance(threadState);
  },
});

export const Enqueue = (queueName) => ({
  type: 'Enqueue',
  queueName,
  label: `${queueName}.enqueue(item);`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars) => {
    memoryVars[queueName].value++;
    advance(threadState);
  },
});

export const SemRelease = (semName) => ({
  type: 'SemRelease',
  semName,
  label: `${semName}.release();`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars) => {
    memoryVars[semName].value++;
    advance(threadState);
  },
});

export const SemWait = (semName) => ({
  type: 'SemWait',
  semName,
  label: `${semName}.wait();`,
  expandable: false,
  isBlocking: (_threadState, memoryVars) => {
    if (memoryVars[semName].value <= 0) {
      return `Waiting for ${semName} to be released.`;
    }
    return false;
  },
  exec: (threadState, memoryVars) => {
    memoryVars[semName].value--;
    advance(threadState);
  },
});

export const CondWait = (lockName) => {
  const makeSubSteps = () => [
    {
      label: `release ${lockName}, sleep`,
      isBlocking: null,
      exec: (threadState, memoryVars, ctx) => {
        const m = memoryVars[lockName];
        if (m.lastLockedByThread !== threadState.id) {
          ctx.setOutcome('win', `SynchronizationLockException: ${lockName}.wait() called without holding the lock.`);
          return;
        }
        threadState.asleep = true;
        m.waiting.push(threadState.id);
        releaseLock(memoryVars, lockName);
        advance(threadState);
      },
    },
    {
      label: `waiting for signal...`,
      isBlocking: (threadState) => {
        if (threadState.asleep) {
          return `Waiting for signal on ${lockName}.`;
        }
        return false;
      },
      exec: (threadState) => { advance(threadState); },
    },
    {
      label: `reacquire ${lockName}`,
      isBlocking: (threadState, memoryVars) => {
        const m = memoryVars[lockName];
        if (m.lastLockedByThread !== null && m.lastLockedByThread !== threadState.id) {
          return `Waiting to reacquire ${lockName}.`;
        }
        return false;
      },
      exec: (threadState, memoryVars) => {
        tryAcquireLock(threadState, memoryVars, lockName);
        advance(threadState);
      },
    },
  ];

  return {
    type: 'CondWait',
    lockName,
    label: `${lockName}.wait();`,
    expandable: true,
    isBlocking: null,
    expand: makeSubSteps,
    exec: (threadState, memoryVars, _prog, ctx) => {
      const subSteps = makeSubSteps();
      threadState.expanded = true;
      threadState.subStepCount = subSteps.length;
      threadState.pc[1] = 0;
      for (const sub of subSteps) {
        if (sub.isBlocking && sub.isBlocking(threadState, memoryVars)) break;
        sub.exec(threadState, memoryVars, ctx);
      }
    },
  };
};

export const CondSignal = (lockName) => ({
  type: 'CondSignal',
  lockName,
  label: `${lockName}.signal();`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, _prog, ctx) => {
    const m = memoryVars[lockName];
    if (m.lastLockedByThread !== threadState.id) {
      ctx.setOutcome('win', `SynchronizationLockException: ${lockName}.signal() called without holding the lock.`);
      return;
    }
    if (m.waiting.length > 0) {
      const sleeperId = m.waiting.shift();
      ctx.wakeThread(sleeperId);
    }
    advance(threadState);
  },
});

export const CondSignalAll = (lockName) => ({
  type: 'CondSignalAll',
  lockName,
  label: `${lockName}.signalAll();`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, _prog, ctx) => {
    const m = memoryVars[lockName];
    if (m.lastLockedByThread !== threadState.id) {
      ctx.setOutcome('win', `SynchronizationLockException: ${lockName}.signalAll() called without holding the lock.`);
      return;
    }
    while (m.waiting.length > 0) {
      const sleeperId = m.waiting.shift();
      ctx.wakeThread(sleeperId);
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

export const AlienCall = (text, lockName, bodyLabel) => ({
  type: 'AlienCall',
  lockName,
  label: `${text};`,
  expandable: true,
  isBlocking: (threadState, memoryVars) => {
    const m = memoryVars[lockName];
    if (m.lastLockedByThread !== null && m.lastLockedByThread !== threadState.id) {
      return `Waiting for lock inside ${text}.`;
    }
    return false;
  },
  expand: () => [
    {
      label: `lock(${lockName});`,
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
    },
    {
      label: bodyLabel,
      isBlocking: null,
      exec: (threadState) => { advance(threadState); },
    },
    {
      label: `unlock(${lockName});`,
      isBlocking: null,
      exec: (threadState, memoryVars) => {
        releaseLock(memoryVars, lockName);
        advance(threadState);
      },
    },
  ],
  exec: (threadState, memoryVars) => {
    tryAcquireLock(threadState, memoryVars, lockName);
    releaseLock(memoryVars, lockName);
    advance(threadState);
  },
});

