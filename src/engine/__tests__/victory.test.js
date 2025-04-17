import { describe, expect, it } from 'vitest';
import { Noop, ProtectedRegion } from '../instructions.js';
import { MonEnter, MonExit } from '../sync.js';
import { lockVar } from '../sharedVars.js';
import { makeSession, Thread } from './testHarness.js';

describe('victory and loss outcomes', () => {
  it('reports a win when two threads are simultaneously at a critical section', () => {
    const session = makeSession([
      Thread('A', [ProtectedRegion()]),
      Thread('B', [ProtectedRegion()]),
    ]);

    expect(session.checkVictory()).toEqual({
      type: 'win',
      reason: 'Two threads reached a protected region simultaneously. Race condition triggered!',
    });
  });

  it('does not report a critical-section win when only one thread is currently there', () => {
    const session = makeSession([
      Thread('A', [ProtectedRegion()]),
      Thread('B', [Noop(), ProtectedRegion()]),
    ]);

    expect(session.checkVictory()).toBeNull();
  });

  it('reports deadlock when all active threads are blocked on locks', () => {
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

  it('reports a loss when all threads finish without triggering a bug', () => {
    const session = makeSession([
      Thread('A', [Noop()]),
      Thread('B', [Noop()]),
    ]);

    session.step(0);
    session.step(1);

    expect(session.checkVictory()).toEqual({
      type: 'lose',
      reason: 'All threads finished without triggering a bug.',
    });
  });
});
