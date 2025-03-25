import { describe, it, expect } from 'vitest';
import { Lit, V, Add, Eq } from '../expressions.js';
import { intVar, varDisplay } from '../variables.js';
import {
  Noop, Flavor, CriticalSection, Assign, Inc, AtomicInc,
  If, EndIf, While, EndWhile, Loop, EndLoop,
  findMatch, advance, jumpTo,
} from '../instructions.js';
import { createEngine, createLevel, Thread, autoIndent } from '../state.js';

const makeEngine = (threads, variables = []) =>
  createEngine(createLevel({
    id: 'test',
    name: 'Test',
    description: '',
    victoryText: '',
    threads,
    variables,
  }));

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
