import { describe, it, expect } from 'vitest';
import { Assign, CriticalSection } from '../instructions.js';
import { Lit } from '../expressions.js';
import { intVar } from '../variables.js';
import { Thread, createLevel } from '../state.js';
import {
  checkVictoryState,
  createInitialState,
  createLevelModel,
  expandState,
  stepState,
} from '../core.js';

const deepFreeze = (value, seen = new WeakSet()) => {
  if (value === null) return value;
  const kind = typeof value;
  if (kind !== 'object' && kind !== 'function') return value;
  if (seen.has(value)) return value;
  seen.add(value);

  const props = Reflect.ownKeys(value);
  props.forEach((key) => {
    const child = value[key];
    deepFreeze(child, seen);
  });

  return Object.freeze(value);
};

const makeModelAndState = (threads, variables = []) => {
  const level = createLevel({
    id: 'immutability',
    name: 'Immutability',
    description: '',
    victoryText: '',
    threads,
    variables,
  });
  const levelModel = createLevelModel(level);
  const state = createInitialState(levelModel);
  return { levelModel, state };
};

describe('core immutability guards', () => {
  it('stepState does not mutate frozen levelModel or state', () => {
    const { levelModel, state } = makeModelAndState(
      [Thread('T', [Assign('x', Lit(9))])],
      [intVar('x', 0)]
    );

    deepFreeze(levelModel);
    deepFreeze(state);

    const next = stepState(levelModel, state, 0);

    expect(next).not.toBe(state);
    expect(next.vars.x.value).toBe(9);
    expect(state.vars.x.value).toBe(0);
    expect(state.threads[0].pc).toEqual([0, 0]);
  });

  it('expandState does not mutate frozen levelModel or state', () => {
    const { levelModel, state } = makeModelAndState(
      [Thread('T', [Assign('x', Lit(1))])],
      [intVar('x', 0)]
    );

    deepFreeze(levelModel);
    deepFreeze(state);

    const next = expandState(levelModel, state, 0);

    expect(next).not.toBe(state);
    expect(next.threads[0].expanded).toBe(true);
    expect(state.threads[0].expanded).toBe(false);
    expect(state.threads[0].pc).toEqual([0, 0]);
  });

  it('checkVictoryState does not mutate frozen levelModel or state', () => {
    const { levelModel, state } = makeModelAndState([
      Thread('A', [CriticalSection()]),
      Thread('B', [CriticalSection()]),
    ]);

    deepFreeze(levelModel);
    deepFreeze(state);

    const outcome = checkVictoryState(levelModel, state);

    expect(outcome?.type).toBe('win');
    expect(state.outcome).toBeNull();
    expect(state.threads[0].pc).toEqual([0, 0]);
    expect(state.threads[1].pc).toEqual([0, 0]);
  });
});
