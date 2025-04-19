import { advance } from './instructions.js';

export const MonEnter = (monitorName) => ({
  type: 'MonEnter',
  label: `lock(${monitorName});`,
  expandable: false,
  isBlocking: (threadState, memoryVars) => {
    const m = memoryVars[monitorName];
    if (m.lastLockedByThread !== null && m.lastLockedByThread !== threadState.id) {
      return `Waiting for thread ${m.lastLockedByThread + 1} to unlock ${monitorName}.`;
    }
    return false;
  },
  exec: (threadState, memoryVars) => {
    const m = memoryVars[monitorName];
    m.lastLockedByThread = threadState.id;
    m.lockCount = (m.lockCount > 0 ? m.lockCount : 0) + 1;
    advance(threadState);
  },
});

export const MonExit = (monitorName) => ({
  type: 'MonExit',
  label: `unlock(${monitorName});`,
  expandable: false,
  isBlocking: null,
  exec: (threadState, memoryVars, _prog, ctx) => {
    const m = memoryVars[monitorName];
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
