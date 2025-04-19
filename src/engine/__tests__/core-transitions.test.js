import { describe, expect, it } from 'vitest';
import { Assign, Noop, ProtectedRegion } from '../instructions.js';
import { Lit } from '../expressions.js';
import { intVar } from '../sharedVars.js';
import {
  canRecordExpand,
  canRecordStep,
  checkVictoryState,
  createInitialState,
  createLevelModel,
  expandState,
  stepState,
} from '../core.js';
import { createLevel, Thread, makeSession } from './testHarness.js';

const deepFreeze = (value, seen = new WeakSet()) => {
  if (value === null) return value;
  const kind = typeof value;
  if (kind !== 'object' && kind !== 'function') return value;
  if (seen.has(value)) return value;
  seen.add(value);

  Reflect.ownKeys(value).forEach((key) => {
    deepFreeze(value[key], seen);
  });
  return Object.freeze(value);
};

describe('pure core transition invariants', () => {
  it('stepState returns a new state and leaves frozen inputs unchanged', () => {
    const levelModel = createLevelModel(createLevel({
      id: 'immut-step',
      name: 'Immutability Step',
      description: '',
      victoryText: '',
      threads: [Thread('T', [Assign('x', Lit(9))])],
      variables: [intVar('x', 0)],
    }));
    const prev = createInitialState(levelModel);
    deepFreeze(levelModel);
    deepFreeze(prev);

    const next = stepState(levelModel, prev, 0);

    expect(next).not.toBe(prev);
    expect(next.memory.x.value).toBe(9);
    expect(prev.memory.x.value).toBe(0);
    expect(prev.threads[0].pc).toEqual([0, 0]);
  });

  it('expandState returns a new state and leaves frozen inputs unchanged', () => {
    const levelModel = createLevelModel(createLevel({
      id: 'immut-expand',
      name: 'Immutability Expand',
      description: '',
      victoryText: '',
      threads: [Thread('T', [Assign('x', Lit(1))])],
      variables: [intVar('x', 0)],
    }));
    const prev = createInitialState(levelModel);
    deepFreeze(levelModel);
    deepFreeze(prev);

    const next = expandState(levelModel, prev, 0);

    expect(next).not.toBe(prev);
    expect(next.threads[0].expanded).toBe(true);
    expect(prev.threads[0].expanded).toBe(false);
  });

  it('checkVictoryState computes outcomes without mutating frozen inputs', () => {
    const levelModel = createLevelModel(createLevel({
      id: 'immut-victory',
      name: 'Immutability Victory',
      description: '',
      victoryText: '',
      threads: [
        Thread('A', [ProtectedRegion()]),
        Thread('B', [ProtectedRegion()]),
      ],
      variables: [],
    }));
    const prev = createInitialState(levelModel);
    deepFreeze(levelModel);
    deepFreeze(prev);

    const outcome = checkVictoryState(levelModel, prev);

    expect(outcome).toEqual({
      type: 'win',
      reason: 'Two threads reached a protected region simultaneously. Race condition triggered!',
    });
    expect(prev.outcome).toBeNull();
    expect(prev.threads[0].pc).toEqual([0, 0]);
    expect(prev.threads[1].pc).toEqual([0, 0]);
  });
});

describe('transition gating and session history', () => {
  it.each([
    {
      name: 'cannot record a step when the thread index does not exist',
      canRecord: (levelModel, state) => canRecordStep(levelModel, state, 99),
      expected: false,
    },
    {
      name: 'cannot record an expand when current instruction is not expandable',
      canRecord: (levelModel, state) => canRecordExpand(levelModel, state, 0),
      expected: false,
    },
  ])('$name', ({ canRecord, expected }) => {
    const levelModel = createLevelModel(createLevel({
      id: 'gating',
      name: 'Gating',
      description: '',
      victoryText: '',
      threads: [Thread('T', [Noop()])],
      variables: [],
    }));
    const state = createInitialState(levelModel);
    expect(canRecord(levelModel, state)).toBe(expected);
  });

  it('undo restores the exact previous state snapshot', () => {
    const session = makeSession(
      [Thread('T', [Assign('x', Lit(9))])],
      [intVar('x', 0)]
    );

    session.step(0);
    expect(session.getState().memory.x.value).toBe(9);

    session.undo();
    const restored = session.getState();
    expect(restored.memory.x.value).toBe(0);
    expect(restored.threads[0].pc).toEqual([0, 0]);
  });

  it('reset restores initial state and clears undo history', () => {
    const session = makeSession(
      [Thread('T', [Assign('x', Lit(7))])],
      [intVar('x', 0)]
    );

    session.step(0);
    expect(session.getState().memory.x.value).toBe(7);

    session.reset();
    expect(session.getState().memory.x.value).toBe(0);
    expect(session.getState().threads[0].pc).toEqual([0, 0]);

    session.undo();
    expect(session.getState().memory.x.value).toBe(0);
    expect(session.getState().threads[0].pc).toEqual([0, 0]);
  });
});
