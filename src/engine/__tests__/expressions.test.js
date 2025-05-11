import { describe, it, expect } from 'vitest';
import {
  Add,
  Eq,
  Lit,
  Neq,
  Sub,
  V,
} from '../expressions.js';
import { intVar, lockVar, displayVar } from '../definitions.js';
import { deepFreeze } from './helpers/deepFreeze.js';

describe('expression evaluation', () => {
  it('literal expression evaluates to its own value', () => {
    expect(Lit(42).evaluate()).toBe(42);
  });

  it('variable expression reads a variable value from shared vars', () => {
    const vars = { x: intVar('x', 7) };
    expect(V('x').evaluate(null, vars)).toBe(7);
  });

  it.each([
    {
      name: 'addition of two literals',
      expr: Add(Lit(3), Lit(4)),
      expected: 7,
    },
    {
      name: 'subtraction of two literals',
      expr: Sub(Lit(9), Lit(4)),
      expected: 5,
    },
  ])('$name returns the expected numeric result', ({ expr, expected }) => {
    expect(expr.evaluate()).toBe(expected);
  });

  it.each([
    {
      name: 'equality returns true for equal values',
      expr: Eq(Lit(1), Lit(1)),
      expected: true,
    },
    {
      name: 'equality returns false for different values',
      expr: Eq(Lit(1), Lit(2)),
      expected: false,
    },
    {
      name: 'inequality returns true for different values',
      expr: Neq(Lit(3), Lit(4)),
      expected: true,
    },
    {
      name: 'inequality returns false for equal values',
      expr: Neq(Lit(5), Lit(5)),
      expected: false,
    },
  ])('$name', ({ expr, expected }) => {
    expect(expr.evaluate()).toBe(expected);
  });
});

describe('expression purity', () => {
  it.each([
    {
      name: 'literal evaluation is read-only',
      expr: Lit(42),
      expected: 42,
    },
    {
      name: 'variable evaluation is read-only',
      expr: V('x'),
      expected: 7,
    },
    {
      name: 'addition evaluation is read-only',
      expr: Add(V('x'), Lit(1)),
      expected: 8,
    },
    {
      name: 'subtraction evaluation is read-only',
      expr: Sub(V('x'), Lit(2)),
      expected: 5,
    },
    {
      name: 'equality evaluation is read-only',
      expr: Eq(V('x'), Lit(7)),
      expected: true,
    },
    {
      name: 'inequality evaluation is read-only',
      expr: Neq(V('x'), Lit(8)),
      expected: true,
    },
  ])('$name', ({ expr, expected }) => {
    const threadState = { id: 0, pc: [0, 0] };
    const memory = {
      x: intVar('x', 7),
      m: lockVar('m'),
    };
    const beforeThread = structuredClone(threadState);
    const beforeMemory = structuredClone(memory);

    deepFreeze(threadState);
    deepFreeze(memory);

    const actual = expr.evaluate(threadState, memory);
    expect(actual).toBe(expected);
    expect(threadState).toEqual(beforeThread);
    expect(memory).toEqual(beforeMemory);
  });
});

describe('variable display formatting', () => {
  it.each([
    {
      name: 'int variables render as their numeric value',
      variable: intVar('x', 5),
      expected: '5',
    },
    {
      name: 'unlocked monitor variables render as unlocked',
      variable: lockVar('m'),
      expected: '[unlocked]',
    },
    {
      name: 'single-depth monitor lock renders owner thread',
      variable: (() => {
        const v = lockVar('m');
        v.lastLockedByThread = 0;
        v.lockCount = 1;
        return v;
      })(),
      expected: '[locked: thread 1]',
    },
    {
      name: 'reentrant monitor lock renders owner and depth',
      variable: (() => {
        const v = lockVar('m');
        v.lastLockedByThread = 1;
        v.lockCount = 3;
        return v;
      })(),
      expected: '[locked: thread 2, depth 3]',
    },
  ])('$name', ({ variable, expected }) => {
    expect(displayVar(variable)).toBe(expected);
  });
});
