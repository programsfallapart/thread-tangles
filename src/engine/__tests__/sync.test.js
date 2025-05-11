import { describe, expect, it } from 'vitest';
import { IfLongTryLock, IfTryLock, Lock, Unlock } from '../instructions.js';
import { Else, EndIf, EndIfLong, Noop } from '../instructions.js';
import { lockVar } from '../definitions.js';
import { makeSession, Thread } from './helpers/engineTestKit.js';

describe('lock instructions', () => {
  it('lock then unlock returns lock state to unlocked', () => {
    const session = makeSession(
      [Thread('T', [Lock('m'), Unlock('m')])],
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
        Thread('A', [Lock('m'), Noop(), Unlock('m')]),
        Thread('B', [Lock('m'), Unlock('m')]),
      ],
      [lockVar('m')]
    );

    session.step(0);
    const state = session.getState();
    const blockedThread = state.threads[1];
    const reason = Lock('m').isBlocking(blockedThread, state.memory);

    expect(typeof reason).toBe('string');
    expect(reason).toContain('Waiting for thread 1');
  });

  it('unlocking from a non-owner thread produces a win outcome with explicit reason', () => {
    const session = makeSession(
      [Thread('A', [Unlock('m')])],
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
        Thread('A', [Lock('x'), Lock('y'), Unlock('y'), Unlock('x')]),
        Thread('B', [Lock('y'), Lock('x'), Unlock('x'), Unlock('y')]),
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

  it('if-try-lock acquires lock and enters body when the lock is free', () => {
    const session = makeSession(
      [Thread('A', [IfTryLock('m', 'acq'), Noop(), Unlock('m'), EndIf('acq')])],
      [lockVar('m')]
    );

    session.step(0);
    const state = session.getState();

    expect(state.threads[0].pc[0]).toBe(1);
    expect(state.memory.m.lastLockedByThread).toBe(0);
    expect(state.memory.m.lockCount).toBe(1);
  });

  it('if-try-lock skips guarded block when lock is held by another thread', () => {
    const session = makeSession(
      [Thread('A', [IfTryLock('m', 'acq'), Noop(), EndIf('acq')])],
      [lockVar('m')]
    );

    const raw = session.getRawState();
    raw.memory.m.lastLockedByThread = 1;
    raw.memory.m.lockCount = 1;

    session.step(0);
    expect(session.getState().threads[0].pc[0]).toBe(2);
  });

  it('if-long-try-lock jumps to else branch when try-lock fails', () => {
    const session = makeSession(
      [Thread('A', [
        IfLongTryLock('m', 'path'),
        Noop(),
        Else('path'),
        Noop(),
        EndIfLong('path'),
      ])],
      [lockVar('m')]
    );

    const raw = session.getRawState();
    raw.memory.m.lastLockedByThread = 1;
    raw.memory.m.lockCount = 1;

    session.step(0);
    expect(session.getState().threads[0].pc[0]).toBe(3);
  });
});
