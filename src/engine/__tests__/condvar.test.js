import { describe, expect, it } from 'vitest';
import { Lock, Unlock, CondWait, CondSignal, CondSignalAll, Noop } from '../instructions.js';
import { lockVar } from '../definitions.js';
import { makeSession, Thread } from './helpers/engineTestKit.js';

describe('condition variable instructions', () => {
  it('CondSignal without holding lock produces a win outcome', () => {
    const session = makeSession(
      [Thread('A', [CondSignal('m')])],
      [lockVar('m')]
    );

    session.step(0);
    expect(session.checkVictory()).toEqual({
      type: 'win',
      reason: 'SynchronizationLockException: m.signal() called without holding the lock.',
    });
  });

  it('CondSignal with no waiters just advances', () => {
    const session = makeSession(
      [Thread('A', [Lock('m'), CondSignal('m'), Unlock('m')])],
      [lockVar('m')]
    );

    session.step(0);
    session.step(0);
    expect(session.getState().threads[0].pc[0]).toBe(2);
    expect(session.getState().memory.m.waiting).toEqual([]);
  });

  it('CondWait without holding lock produces a win outcome', () => {
    const session = makeSession(
      [Thread('A', [CondWait('m')])],
      [lockVar('m')]
    );

    session.step(0);
    expect(session.checkVictory()).toEqual({
      type: 'win',
      reason: 'SynchronizationLockException: m.wait() called without holding the lock.',
    });
  });

  it('CondWait step without expand auto-expands and blocks at await-signal', () => {
    const session = makeSession(
      [Thread('A', [Lock('m'), CondWait('m'), Noop()])],
      [lockVar('m')]
    );

    session.step(0);
    session.step(0);

    const state = session.getRawState();
    expect(state.threads[0].expanded).toBe(true);
    expect(state.threads[0].pc[1]).toBe(1);
    expect(state.threads[0].asleep).toBe(true);
    expect(state.memory.m.lockCount).toBe(0);
    expect(state.memory.m.lastLockedByThread).toBeNull();
    expect(state.memory.m.waiting).toEqual([0]);
  });

  it('CondWait expanded: release+sleep adds to wait queue and releases lock', () => {
    const session = makeSession(
      [Thread('A', [Lock('m'), CondWait('m'), Noop()])],
      [lockVar('m')]
    );

    session.step(0);
    session.expand(0);
    session.step(0);

    const state = session.getRawState();
    expect(state.threads[0].asleep).toBe(true);
    expect(state.memory.m.waiting).toEqual([0]);
    expect(state.memory.m.lockCount).toBe(0);
    expect(state.memory.m.lastLockedByThread).toBeNull();
  });

  it('CondWait expanded: thread blocks on sub-step 2 until signaled', () => {
    const session = makeSession(
      [
        Thread('A', [Lock('m'), CondWait('m'), Noop()]),
        Thread('B', [Lock('m'), CondSignal('m'), Unlock('m')]),
      ],
      [lockVar('m')]
    );

    session.step(0);
    session.expand(0);
    session.step(0);

    const subSteps = CondWait('m').expand();
    const raw = session.getRawState();
    const reason = subSteps[1].isBlocking(raw.threads[0], raw.memory);
    expect(typeof reason).toBe('string');
    expect(reason).toContain('Waiting for signal');

    session.step(1);
    session.step(1);

    const afterSignal = session.getRawState();
    expect(afterSignal.threads[0].asleep).toBe(false);
    expect(afterSignal.memory.m.waiting).toEqual([]);
  });

  it('CondWait expanded: full flow through signal and reacquire', () => {
    const session = makeSession(
      [
        Thread('A', [Lock('m'), CondWait('m'), Unlock('m')]),
        Thread('B', [Lock('m'), CondSignal('m'), Unlock('m')]),
      ],
      [lockVar('m')]
    );

    session.step(0);
    session.expand(0);
    session.step(0);

    session.step(1);
    session.step(1);

    session.step(0);

    session.step(1);

    session.step(0);

    const state = session.getRawState();
    expect(state.threads[0].expanded).toBe(false);
    expect(state.threads[0].pc[0]).toBe(2);
    expect(state.memory.m.lastLockedByThread).toBe(0);
    expect(state.memory.m.lockCount).toBe(1);
  });

  it('CondWait reacquire sub-step blocks if lock is held by another thread', () => {
    const session = makeSession(
      [
        Thread('A', [Lock('m'), CondWait('m'), Unlock('m')]),
        Thread('B', [Lock('m'), CondSignal('m'), Noop(), Unlock('m')]),
      ],
      [lockVar('m')]
    );

    session.step(0);
    session.expand(0);
    session.step(0);

    session.step(1);
    session.step(1);

    session.step(0);

    const subSteps = CondWait('m').expand();
    const raw = session.getRawState();
    const reason = subSteps[2].isBlocking(raw.threads[0], raw.memory);
    expect(typeof reason).toBe('string');
    expect(reason).toContain('Waiting to reacquire');
  });

  it('CondSignal wakes first waiter in FIFO order', () => {
    const session = makeSession(
      [
        Thread('A', [Lock('m'), CondWait('m'), Unlock('m')]),
        Thread('B', [Lock('m'), CondWait('m'), Unlock('m')]),
        Thread('C', [Lock('m'), CondSignal('m'), Unlock('m')]),
      ],
      [lockVar('m')]
    );

    session.step(0);
    session.expand(0);
    session.step(0);

    session.step(1);
    session.expand(1);
    session.step(1);

    const beforeSignal = session.getRawState();
    expect(beforeSignal.memory.m.waiting).toEqual([0, 1]);

    session.step(2);
    session.step(2);

    const afterSignal = session.getRawState();
    expect(afterSignal.threads[0].asleep).toBe(false);
    expect(afterSignal.threads[1].asleep).toBe(true);
    expect(afterSignal.memory.m.waiting).toEqual([1]);
  });

  it('CondSignalAll wakes all waiters', () => {
    const session = makeSession(
      [
        Thread('A', [Lock('m'), CondWait('m'), Unlock('m')]),
        Thread('B', [Lock('m'), CondWait('m'), Unlock('m')]),
        Thread('C', [Lock('m'), CondSignalAll('m'), Unlock('m')]),
      ],
      [lockVar('m')]
    );

    session.step(0);
    session.expand(0);
    session.step(0);

    session.step(1);
    session.expand(1);
    session.step(1);

    session.step(2);
    session.step(2);

    const afterSignal = session.getRawState();
    expect(afterSignal.threads[0].asleep).toBe(false);
    expect(afterSignal.threads[1].asleep).toBe(false);
    expect(afterSignal.memory.m.waiting).toEqual([]);
  });
});
