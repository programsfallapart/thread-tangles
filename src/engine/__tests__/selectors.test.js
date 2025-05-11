import { describe, expect, it } from 'vitest';
import { Assign } from '../instructions.js';
import { Lit } from '../expressions.js';
import { intVar, lockVar } from '../definitions.js';
import { Lock } from '../instructions.js';
import { makeSession, Thread } from './helpers/engineTestKit.js';
import {
  selectThreadActionAvailability,
  selectThreadStatus,
} from '../runtime.js';

describe('engine selectors', () => {
  it('does not retain legacy scheduler fields in runtime state', () => {
    const harness = makeSession(
      [Thread('T', [Assign('x', Lit(1))])],
      [intVar('x', 0), lockVar('m')]
    );
    const raw = harness.getRawState();

    expect(raw.threads[0]).not.toHaveProperty('asleep');
    expect(raw.memory.m).not.toHaveProperty('waiting');
  });

  it('returns canonical action availability for instruction vs sub-step mode', () => {
    const harness = makeSession(
      [Thread('T', [Assign('x', Lit(1))])],
      [intVar('x', 0)]
    );
    const initial = selectThreadActionAvailability(harness.levelModel, harness.getRawState(), 0);
    expect(initial).toEqual({
      canStep: true,
      canStepInstruction: true,
      canStepSubStep: false,
      canExpand: true,
    });

    harness.expand(0);
    const expanded = selectThreadActionAvailability(harness.levelModel, harness.getRawState(), 0);
    expect(expanded).toEqual({
      canStep: true,
      canStepInstruction: false,
      canStepSubStep: true,
      canExpand: false,
    });
  });

  it('reports status and blocking reason from engine rules', () => {
    const harness = makeSession(
      [
        Thread('T1', [Lock('m')]),
        Thread('T2', [Lock('m')]),
      ],
      [lockVar('m')]
    );
    harness.step(0);

    const status = selectThreadStatus(harness.levelModel, harness.getRawState(), 1);
    expect(status.done).toBe(false);
    expect(status.blocked).toBe(true);
    expect(status.statusLabel).toBe('blocked');
    expect(status.blockingReason).toContain('Waiting for thread 1');
  });

  it('marks thread as done when pc reached program end', () => {
    const harness = makeSession(
      [Thread('T', [Assign('x', Lit(1))])],
      [intVar('x', 0)]
    );

    harness.step(0);

    const status = selectThreadStatus(harness.levelModel, harness.getRawState(), 0);
    expect(status.done).toBe(true);
    expect(status.blocked).toBe(false);
    expect(status.statusLabel).toBe('done');

    const actions = selectThreadActionAvailability(harness.levelModel, harness.getRawState(), 0);
    expect(actions).toEqual({
      canStep: false,
      canStepInstruction: false,
      canStepSubStep: false,
      canExpand: false,
    });
  });
});
