import { describe, it, expect } from 'vitest';
import {
  Add,
  Eq,
  Lit,
  MonTryEnter,
  Neq,
  Sub,
  V,
} from '../expressions.js';
import { intVar, lockVar, displayVar } from '../sharedVars.js';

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

describe('monitor try-enter expression', () => {
  it('acquires a free lock and increments depth for the caller thread', () => {
    const vars = { m: lockVar('m') };
    const threadState = { id: 0 };

    const acquired = MonTryEnter('m').evaluate(threadState, vars);

    expect(acquired).toBe(true);
    expect(vars.m.lastLockedByThread).toBe(0);
    expect(vars.m.lockCount).toBe(1);
  });

  it('returns false and keeps lock state unchanged when owned by another thread', () => {
    const vars = { m: lockVar('m') };
    vars.m.lastLockedByThread = 1;
    vars.m.lockCount = 1;

    const acquired = MonTryEnter('m').evaluate({ id: 0 }, vars);

    expect(acquired).toBe(false);
    expect(vars.m.lastLockedByThread).toBe(1);
    expect(vars.m.lockCount).toBe(1);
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
