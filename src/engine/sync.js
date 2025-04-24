import { advance, jumpTo } from './instructions.js';

const getJumpTarget = (compiledProgram, jumpKind, index, instructionType, name) => {
  const target = compiledProgram?.[jumpKind]?.[index];
  if (!Number.isInteger(target)) {
    throw new Error(
      `[runtime:${instructionType}:${name ?? '?'}:${index}] Missing compiled jump target for "${jumpKind}".`
    );
  }
  return target;
};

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
