import { describe, expect, it } from 'vitest';
import { MonEnter, MonExit } from '../sync.js';
import { Noop } from '../instructions.js';
import { lockVar } from '../sharedVars.js';
import { makeSession, Thread } from './testHarness.js';

describe('monitor lock instructions', () => {
  it('lock then unlock returns monitor state to unlocked', () => {
    const session = makeSession(
      [Thread('T', [MonEnter('m'), MonExit('m')])],
      [lockVar('m')]
    );

    session.step(0);
    const afterLock = session.getState();
    expect(afterLock.memory.m.lockCount).toBe(1);
    expect(afterLock.memory.m.lastLockedByThread).toBe(0);

    session.step(0);
    const afterUnlock = session.getState();
    expect(afterUnlock.memory.m.lockCount).toBe(0);
    expect(afterUnlock.memory.m.lastLockedByThread).toBeNull();
  });

  it('second thread is reported as blocked while the first thread holds the lock', () => {
    const session = makeSession(
      [
        Thread('A', [MonEnter('m'), Noop(), MonExit('m')]),
        Thread('B', [MonEnter('m'), MonExit('m')]),
      ],
      [lockVar('m')]
    );

    session.step(0);
    const state = session.getState();
    const blockedThread = state.threads[1];
    const reason = MonEnter('m').isBlocking(blockedThread, state.memory);

    expect(typeof reason).toBe('string');
    expect(reason).toContain('Waiting for thread 1');
  });

  it('unlocking from a non-owner thread produces a win outcome with explicit reason', () => {
    const session = makeSession(
      [Thread('A', [MonExit('m')])],
      [lockVar('m')]
    );

    session.step(0);
    expect(session.checkVictory()).toEqual({
      type: 'win',
      reason: 'SynchronizationLockException: thread 1 released a lock it did not own.',
    });
  });

  it('opposite lock ordering can produce a deadlock outcome', () => {
    const session = makeSession(
      [
        Thread('A', [MonEnter('x'), MonEnter('y'), MonExit('y'), MonExit('x')]),
        Thread('B', [MonEnter('y'), MonEnter('x'), MonExit('x'), MonExit('y')]),
      ],
      [lockVar('x'), lockVar('y')]
    );

    session.step(0);
    session.step(1);

    expect(session.checkVictory()).toEqual({
      type: 'win',
      reason: 'Deadlock! All threads are permanently blocked.',
    });
  });
});
