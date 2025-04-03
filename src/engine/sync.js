import { advance } from './instructions.js';

export const MonEnter = (monitorName) => ({
  type: 'MonEnter',
  label: `lock(${monitorName});`,
  expandable: false,
  isBlocking: (ts, vars) => {
    const m = vars[monitorName];
    if (m.lastLockedByThread !== null && m.lastLockedByThread !== ts.id) {
      return `Waiting for thread ${m.lastLockedByThread + 1} to unlock ${monitorName}.`;
    }
    return false;
  },
  exec: (ts, vars) => {
    const m = vars[monitorName];
    m.lastLockedByThread = ts.id;
    m.lockCount = (m.lockCount > 0 ? m.lockCount : 0) + 1;
    advance(ts);
  },
});

export const MonExit = (monitorName) => ({
  type: 'MonExit',
  label: `unlock(${monitorName});`,
  expandable: false,
  isBlocking: null,
  exec: (ts, vars, _prog, ctx) => {
    const m = vars[monitorName];
    if (m.lastLockedByThread !== ts.id) {
      ctx.setOutcome(
        'win',
        `SynchronizationLockException: thread ${ts.id + 1} released a lock it did not own.`
      );
      advance(ts);
      return;
    }
    m.lockCount--;
    if (m.lockCount <= 0) {
      m.lastLockedByThread = null;
    }
    advance(ts);
  },
});
