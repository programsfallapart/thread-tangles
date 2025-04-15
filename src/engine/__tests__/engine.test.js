import { describe, it, expect } from 'vitest';
import { Lit, V, Add, Eq, Neq, MonTryEnter } from '../expressions.js';
import { intVar, objVar, varDisplay } from '../variables.js';
import {
  Noop, Flavor, Failure, CriticalSection, Assign, Inc, AtomicInc,
  If, EndIf, IfLong, Else, EndIfLong, While, EndWhile, Loop, EndLoop,
  findMatch, advance, jumpTo,
} from '../instructions.js';
import { MonEnter, MonExit } from '../sync.js';
import { createLevel, Thread, autoIndent } from '../state.js';
import {
  canRecordExpand,
  canRecordStep,
  checkVictoryState,
  createInitialState,
  createLevelModel,
  expandState,
  getPublicState,
  stepState,
} from '../core.js';

const makeEngine = (threads, variables = []) => {
  const level = createLevel({
    id: 'test',
    name: 'Test',
    description: '',
    victoryText: '',
    threads,
    variables,
  });
  const levelModel = createLevelModel(level);
  const freshState = () => createInitialState(levelModel);
  let present = freshState();
  const history = [];

  return {
    getState: () => getPublicState(levelModel, present),
    step: (tid) => {
      if (!canRecordStep(levelModel, present, tid)) return;
      history.push(present);
      present = stepState(levelModel, present, tid);
    },
    expand: (tid) => {
      if (!canRecordExpand(levelModel, present, tid)) return;
      history.push(present);
      present = expandState(levelModel, present, tid);
    },
    undo: () => {
      if (history.length === 0) return;
      present = history.pop();
    },
    reset: () => {
      history.length = 0;
      present = freshState();
    },
    checkVictory: () => checkVictoryState(levelModel, present),
  };
};

describe('expressions', () => {
  it('Lit evaluates to its value', () => {
    expect(Lit(42).evaluate()).toBe(42);
  });

  it('V reads from vars', () => {
    const vars = { x: intVar('x', 7) };
    expect(V('x').evaluate(null, vars)).toBe(7);
  });

  it('Add sums two expressions', () => {
    expect(Add(Lit(3), Lit(4)).evaluate()).toBe(7);
  });

  it('Eq compares values', () => {
    expect(Eq(Lit(1), Lit(1)).evaluate()).toBe(true);
    expect(Eq(Lit(1), Lit(2)).evaluate()).toBe(false);
  });
});

describe('varDisplay', () => {
  it('shows int value', () => {
    expect(varDisplay(intVar('x', 5))).toBe('5');
  });
});

describe('advance helper', () => {
  it('increments major PC when not expanded', () => {
    const ts = { pc: [0, 0], expanded: false, subStepCount: 0 };
    advance(ts);
    expect(ts.pc).toEqual([1, 0]);
  });

  it('increments minor PC when expanded and stays expanded', () => {
    const ts = { pc: [0, 0], expanded: true, subStepCount: 3 };
    advance(ts);
    expect(ts.pc).toEqual([0, 1]);
    expect(ts.expanded).toBe(true);
  });

  it('exits expanded when last sub-step is done', () => {
    const ts = { pc: [0, 2], expanded: true, subStepCount: 3 };
    advance(ts);
    expect(ts.expanded).toBe(false);
    expect(ts.pc).toEqual([1, 0]);
  });
});

describe('jumpTo helper', () => {
  it('sets PC and clears expanded', () => {
    const ts = { pc: [3, 1], expanded: true, subStepCount: 2 };
    jumpTo(ts, 7);
    expect(ts.pc).toEqual([7, 0]);
    expect(ts.expanded).toBe(false);
  });
});

describe('findMatch', () => {
  it('finds EndIf by name', () => {
    const prog = [If(Lit(true), 'a'), Noop(), EndIf('a')];
    expect(findMatch(prog, 'a', 'EndIf')).toBe(2);
  });
});

describe('Noop + Flavor', () => {
  it('Noop advances the thread', () => {
    const engine = makeEngine([Thread('T', [Noop()])]);
    engine.step(0);
    expect(engine.getState().threads[0].pc[0]).toBe(1);
  });

  it('Flavor advances the thread', () => {
    const engine = makeEngine([Thread('T', [Flavor('doWork()')])]);
    engine.step(0);
    expect(engine.getState().threads[0].pc[0]).toBe(1);
  });
});

describe('Assign (expandable)', () => {
  it('runs atomically when not expanded', () => {
    const engine = makeEngine(
      [Thread('T', [Assign('x', Lit(99))])],
      [intVar('x', 0)]
    );
    engine.step(0);
    expect(engine.getState().vars.x.value).toBe(99);
    expect(engine.getState().threads[0].pc[0]).toBe(1);
  });

  it('runs sub-steps when expanded', () => {
    const engine = makeEngine(
      [Thread('T', [Assign('x', Lit(5))])],
      [intVar('x', 0)]
    );
    engine.expand(0);
    expect(engine.getState().threads[0].expanded).toBe(true);

    engine.step(0); // temp = 5
    expect(engine.getState().threads[0].pc[1]).toBe(1);
    expect(engine.getState().vars.x.value).toBe(0); // not written yet

    engine.step(0); // x = temp
    expect(engine.getState().threads[0].expanded).toBe(false);
    expect(engine.getState().vars.x.value).toBe(5);
    expect(engine.getState().threads[0].pc[0]).toBe(1);
  });
});

describe('If / EndIf', () => {
  it('enters branch when condition is true', () => {
    const prog = [If(Lit(true), 'a'), Noop(), EndIf('a'), Noop()];
    const engine = makeEngine([Thread('T', prog)]);
    engine.step(0); // if(true) → advance
    expect(engine.getState().threads[0].pc[0]).toBe(1);
  });

  it('skips branch when condition is false', () => {
    const prog = [If(Lit(false), 'a'), Noop(), EndIf('a'), Noop()];
    const engine = makeEngine([Thread('T', prog)]);
    engine.step(0); // if(false) → jump to EndIf(idx=2)
    expect(engine.getState().threads[0].pc[0]).toBe(2);
  });
});

describe('Inc (expandable)', () => {
  it('atomic inc works', () => {
    const engine = makeEngine(
      [Thread('T', [Inc('n')])],
      [intVar('n', 10)]
    );
    engine.step(0);
    expect(engine.getState().vars.n.value).toBe(11);
  });
});

describe('AtomicInc', () => {
  it('increments atomically', () => {
    const engine = makeEngine(
      [Thread('T', [AtomicInc('n')])],
      [intVar('n', 3)]
    );
    engine.step(0);
    expect(engine.getState().vars.n.value).toBe(4);
  });
});

describe('While / EndWhile', () => {
  it('loops back while condition is true then exits', () => {
    const vars = [intVar('i', 0)];
    const prog = [
      While(Eq(V('i'), Lit(0)), 'w'),
      AtomicInc('i'),
      EndWhile('w'),
      Noop(),
    ];
    const engine = makeEngine([Thread('T', prog)], vars);
    engine.step(0); // while(i==0) true → advance
    engine.step(0); // AtomicInc(i) → i=1
    engine.step(0); // EndWhile → jump back to While
    engine.step(0); // while(i==0) false → jump past EndWhile to idx 3
    expect(engine.getState().threads[0].pc[0]).toBe(3);
    expect(engine.getState().vars.i.value).toBe(1);
  });
});

describe('Loop / EndLoop', () => {
  it('EndLoop jumps back to Loop', () => {
    const prog = [Loop('outer'), Noop(), EndLoop('outer')];
    const engine = makeEngine([Thread('T', prog)]);
    engine.step(0); // Loop → advance
    engine.step(0); // Noop → advance
    engine.step(0); // EndLoop → jump to 0
    expect(engine.getState().threads[0].pc[0]).toBe(0);
  });
});

describe('undo', () => {
  it('restores state before a step', () => {
    const engine = makeEngine(
      [Thread('T', [Assign('x', Lit(9))])],
      [intVar('x', 0)]
    );
    engine.step(0);
    expect(engine.getState().vars.x.value).toBe(9);
    engine.undo();
    expect(engine.getState().vars.x.value).toBe(0);
    expect(engine.getState().threads[0].pc[0]).toBe(0);
  });

  it('restores expanded state', () => {
    const engine = makeEngine(
      [Thread('T', [Assign('x', Lit(1))])],
      [intVar('x', 0)]
    );
    engine.expand(0);
    expect(engine.getState().threads[0].expanded).toBe(true);
    engine.undo();
    expect(engine.getState().threads[0].expanded).toBe(false);
  });
});

describe('checkVictory — CriticalSection overlap', () => {
  it('detects two threads at CriticalSection', () => {
    const engine = makeEngine([
      Thread('A', [CriticalSection()]),
      Thread('B', [CriticalSection()]),
    ]);
    const result = engine.checkVictory();
    expect(result?.type).toBe('win');
  });

  it('no win if only one thread is at CriticalSection', () => {
    const engine = makeEngine([
      Thread('A', [CriticalSection()]),
      Thread('B', [Noop(), CriticalSection()]),
    ]);
    expect(engine.checkVictory()).toBeNull();
  });
});

describe('autoIndent', () => {
  it('indents instructions inside If block', () => {
    const prog = [If(Lit(true), 'a'), Noop(), EndIf('a')];
    const indented = autoIndent(prog);
    expect(indented[0].indent).toBe(0);
    expect(indented[1].indent).toBe(1);
    expect(indented[2].indent).toBe(0);
  });
});

describe('reset', () => {
  it('resets to initial state', () => {
    const engine = makeEngine(
      [Thread('T', [Assign('x', Lit(7))])],
      [intVar('x', 0)]
    );
    engine.step(0);
    engine.reset();
    expect(engine.getState().vars.x.value).toBe(0);
    expect(engine.getState().threads[0].pc[0]).toBe(0);
  });
});

describe('Neq expression', () => {
  it('returns true for different values', () => {
    expect(Neq(Lit(1), Lit(2)).evaluate()).toBe(true);
  });

  it('returns false for equal values', () => {
    expect(Neq(Lit(3), Lit(3)).evaluate()).toBe(false);
  });
});

describe('IfLong / Else / EndIfLong', () => {
  it('enters if branch when true', () => {
    const prog = [IfLong(Lit(true), 'b'), Noop(), Else('b'), Noop(), EndIfLong('b')];
    const engine = makeEngine([Thread('T', prog)]);
    engine.step(0);
    expect(engine.getState().threads[0].pc[0]).toBe(1);
  });

  it('jumps to else branch when false', () => {
    const prog = [IfLong(Lit(false), 'b'), Noop(), Else('b'), Noop(), EndIfLong('b')];
    const engine = makeEngine([Thread('T', prog)]);
    engine.step(0);
    expect(engine.getState().threads[0].pc[0]).toBe(3);
  });

  it('skips else after completing if branch', () => {
    const prog = [IfLong(Lit(true), 'b'), Noop(), Else('b'), Noop(), EndIfLong('b'), Noop()];
    const engine = makeEngine([Thread('T', prog)]);
    engine.step(0); // if(true) → advance to 1
    engine.step(0); // Noop → advance to 2 (Else)
    engine.step(0); // Else → jump to EndIfLong(4)
    expect(engine.getState().threads[0].pc[0]).toBe(4);
  });
});

describe('Failure instruction', () => {
  it('sets win outcome with reason', () => {
    const engine = makeEngine([
      Thread('T', [Failure('assert(x > 0);', 'Assertion failed: x must be positive')]),
    ]);
    engine.step(0);
    expect(engine.checkVictory()?.type).toBe('win');
    expect(engine.checkVictory()?.reason).toContain('Assertion failed');
  });
});

describe('MonEnter / MonExit', () => {
  it('acquires and releases a lock', () => {
    const engine = makeEngine(
      [Thread('T', [MonEnter('m'), MonExit('m')])],
      [objVar('m')]
    );
    engine.step(0);
    expect(engine.getState().vars.m.lockCount).toBe(1);
    expect(engine.getState().vars.m.lastLockedByThread).toBe(0);
    engine.step(0);
    expect(engine.getState().vars.m.lockCount).toBe(0);
    expect(engine.getState().vars.m.lastLockedByThread).toBeNull();
  });

  it('blocks a second thread when lock is held', () => {
    const engine = makeEngine(
      [
        Thread('A', [MonEnter('m'), Noop(), MonExit('m')]),
        Thread('B', [MonEnter('m'), MonExit('m')]),
      ],
      [objVar('m')]
    );
    engine.step(0); // A acquires lock
    const bState = engine.getState().threads[1];
    const blocking = MonEnter('m').isBlocking(bState, engine.getState().vars);
    expect(blocking).toBeTruthy();
  });

  it('detects deadlock when both threads block', () => {
    const engine = makeEngine(
      [
        Thread('A', [MonEnter('x'), MonEnter('y'), MonExit('y'), MonExit('x')]),
        Thread('B', [MonEnter('y'), MonEnter('x'), MonExit('x'), MonExit('y')]),
      ],
      [objVar('x'), objVar('y')]
    );
    engine.step(0); // A locks x
    engine.step(1); // B locks y
    // Now A wants y (held by B) and B wants x (held by A) → deadlock
    expect(engine.checkVictory()?.type).toBe('win');
  });
});

describe('MonTryEnter expression', () => {
  it('acquires lock and returns true when free', () => {
    const vars = { m: objVar('m') };
    const ts = { id: 0 };
    expect(MonTryEnter('m').evaluate(ts, vars)).toBe(true);
    expect(vars.m.lockCount).toBe(1);
    expect(vars.m.lastLockedByThread).toBe(0);
  });

  it('returns false when held by another thread', () => {
    const vars = { m: objVar('m') };
    vars.m.lastLockedByThread = 1;
    vars.m.lockCount = 1;
    expect(MonTryEnter('m').evaluate({ id: 0 }, vars)).toBe(false);
    expect(vars.m.lockCount).toBe(1);
  });
});

describe('objVar display', () => {
  it('shows unlocked state', () => {
    expect(varDisplay(objVar('m'))).toBe('[unlocked]');
  });

  it('shows locked state with thread', () => {
    const v = objVar('m');
    v.lastLockedByThread = 0;
    v.lockCount = 1;
    expect(varDisplay(v)).toBe('[locked: thread 1]');
  });

  it('shows reentrant depth', () => {
    const v = objVar('m');
    v.lastLockedByThread = 1;
    v.lockCount = 3;
    expect(varDisplay(v)).toBe('[locked: thread 2, depth 3]');
  });
});

describe('core transitions are immutable', () => {
  it('stepState returns a new state without mutating input', () => {
    const level = createLevel({
      id: 'immut-step',
      name: 'Immutability Step',
      description: '',
      victoryText: '',
      threads: [Thread('T', [Assign('x', Lit(9))])],
      variables: [intVar('x', 0)],
    });
    const model = createLevelModel(level);
    const prev = createInitialState(model);

    const next = stepState(model, prev, 0);

    expect(prev.vars.x.value).toBe(0);
    expect(next.vars.x.value).toBe(9);
    expect(next).not.toBe(prev);
  });

  it('expandState returns a new state without mutating input', () => {
    const level = createLevel({
      id: 'immut-expand',
      name: 'Immutability Expand',
      description: '',
      victoryText: '',
      threads: [Thread('T', [Assign('x', Lit(1))])],
      variables: [intVar('x', 0)],
    });
    const model = createLevelModel(level);
    const prev = createInitialState(model);

    const next = expandState(model, prev, 0);

    expect(prev.threads[0].expanded).toBe(false);
    expect(next.threads[0].expanded).toBe(true);
    expect(next).not.toBe(prev);
  });
});
