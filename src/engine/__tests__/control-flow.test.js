import { describe, expect, it } from 'vitest';
import {
  advance,
  Assign,
  AtomicInc,
  Else,
  EndIf,
  EndIfLong,
  EndLoop,
  EndWhile,
  Failure,
  findMatch,
  Flavor,
  If,
  IfLong,
  Inc,
  jumpTo,
  Loop,
  Noop,
  While,
} from '../instructions.js';
import { Eq, Lit, V } from '../expressions.js';
import { intVar } from '../sharedVars.js';
import { autoIndent } from '../state.js';
import { makeSession, Thread } from './helpers/engineTestKit.js';

describe('instruction pointer helpers', () => {
  it.each([
    {
      name: 'non-expanded thread advances the major program counter',
      input: { pc: [0, 0], expanded: false, subStepCount: 0 },
      expectedPc: [1, 0],
      expectedExpanded: false,
    },
    {
      name: 'expanded thread advances the minor program counter before completion',
      input: { pc: [0, 0], expanded: true, subStepCount: 3 },
      expectedPc: [0, 1],
      expectedExpanded: true,
    },
    {
      name: 'expanded thread exits expansion after final sub-step',
      input: { pc: [0, 2], expanded: true, subStepCount: 3 },
      expectedPc: [1, 0],
      expectedExpanded: false,
    },
  ])('$name', ({ input, expectedPc, expectedExpanded }) => {
    const threadState = { ...input };
    advance(threadState);
    expect(threadState.pc).toEqual(expectedPc);
    expect(threadState.expanded).toBe(expectedExpanded);
  });

  it('jumpTo moves the thread to a new line and clears expansion mode', () => {
    const threadState = { pc: [3, 1], expanded: true, subStepCount: 2 };
    jumpTo(threadState, 7);
    expect(threadState.pc).toEqual([7, 0]);
    expect(threadState.expanded).toBe(false);
    expect(threadState.subStepCount).toBe(0);
  });

  it('findMatch returns the matching block terminator index for a named block', () => {
    const program = [If(Lit(true), 'gate'), Noop(), EndIf('gate')];
    expect(findMatch(program, 'gate', 'EndIf')).toBe(2);
  });
});

describe('basic instruction execution', () => {
  it.each([
    { name: 'Noop', instruction: Noop() },
    { name: 'Flavor', instruction: Flavor('doWork()') },
  ])('$name advances by one instruction', ({ instruction }) => {
    const session = makeSession([Thread('T', [instruction])]);
    session.step(0);
    expect(session.getState().threads[0].pc).toEqual([1, 0]);
  });

  it('assign executes atomically when not expanded', () => {
    const session = makeSession(
      [Thread('T', [Assign('x', Lit(99))])],
      [intVar('x', 0)]
    );

    session.step(0);
    const state = session.getState();

    expect(state.memory.x.value).toBe(99);
    expect(state.threads[0].pc).toEqual([1, 0]);
  });

  it('assign executes as two sub-steps when expanded', () => {
    const session = makeSession(
      [Thread('T', [Assign('x', Lit(5))])],
      [intVar('x', 0)]
    );

    session.expand(0);
    expect(session.getState().threads[0].expanded).toBe(true);

    session.step(0);
    expect(session.getState().threads[0].pc).toEqual([0, 1]);
    expect(session.getState().memory.x.value).toBe(0);

    session.step(0);
    const state = session.getState();
    expect(state.memory.x.value).toBe(5);
    expect(state.threads[0].expanded).toBe(false);
    expect(state.threads[0].pc).toEqual([1, 0]);
  });

  it.each([
    {
      name: 'non-atomic increment instruction',
      instruction: Inc('n'),
      initial: 10,
      expected: 11,
    },
    {
      name: 'atomic increment instruction',
      instruction: AtomicInc('n'),
      initial: 3,
      expected: 4,
    },
  ])('$name increments the target variable by one', ({ instruction, initial, expected }) => {
    const session = makeSession(
      [Thread('T', [instruction])],
      [intVar('n', initial)]
    );
    session.step(0);
    expect(session.getState().memory.n.value).toBe(expected);
  });
});

describe('branching and looping semantics', () => {
  it.each([
    {
      name: 'if true enters branch body',
      first: If(Lit(true), 'branch'),
      expectedPc: 1,
    },
    {
      name: 'if false skips directly to matching EndIf',
      first: If(Lit(false), 'branch'),
      expectedPc: 2,
    },
  ])('$name', ({ first, expectedPc }) => {
    const program = [first, Noop(), EndIf('branch'), Noop()];
    const session = makeSession([Thread('T', program)]);
    session.step(0);
    expect(session.getState().threads[0].pc[0]).toBe(expectedPc);
  });

  it('while loop returns to the condition until it becomes false', () => {
    const session = makeSession(
      [Thread('T', [
        While(Eq(V('i'), Lit(0)), 'w'),
        AtomicInc('i'),
        EndWhile('w'),
        Noop(),
      ])],
      [intVar('i', 0)]
    );

    session.step(0);
    session.step(0);
    session.step(0);
    session.step(0);

    const state = session.getState();
    expect(state.memory.i.value).toBe(1);
    expect(state.threads[0].pc[0]).toBe(3);
  });

  it('loop/endloop creates an unconditional cycle back to the loop header', () => {
    const session = makeSession([Thread('T', [Loop('outer'), Noop(), EndLoop('outer')])]);
    session.step(0);
    session.step(0);
    session.step(0);
    expect(session.getState().threads[0].pc[0]).toBe(0);
  });

  it.each([
    {
      name: 'if-long true path enters body',
      condition: Lit(true),
      expectedPc: 1,
    },
    {
      name: 'if-long false path jumps to first else-body instruction',
      condition: Lit(false),
      expectedPc: 3,
    },
  ])('$name', ({ condition, expectedPc }) => {
    const program = [
      IfLong(condition, 'path'),
      Noop(),
      Else('path'),
      Noop(),
      EndIfLong('path'),
    ];
    const session = makeSession([Thread('T', program)]);
    session.step(0);
    expect(session.getState().threads[0].pc[0]).toBe(expectedPc);
  });

  it('else instruction skips the else-body when the if branch already executed', () => {
    const session = makeSession([Thread('T', [
      IfLong(Lit(true), 'path'),
      Noop(),
      Else('path'),
      Noop(),
      EndIfLong('path'),
      Noop(),
    ])]);

    session.step(0);
    session.step(0);
    session.step(0);
    expect(session.getState().threads[0].pc[0]).toBe(4);
  });
});

describe('instruction metadata helpers', () => {
  it('autoIndent increases indentation inside a simple if block', () => {
    const program = [If(Lit(true), 'gate'), Noop(), EndIf('gate')];
    const indented = autoIndent(program);

    expect(indented[0].indent).toBe(0);
    expect(indented[1].indent).toBe(1);
    expect(indented[2].indent).toBe(0);
  });

  it('failure instruction sets a win outcome with the provided reason', () => {
    const message = 'Assertion failed: x must be positive';
    const session = makeSession([
      Thread('T', [Failure('assert(x > 0);', message)]),
    ]);

    session.step(0);
    expect(session.checkVictory()).toEqual({
      type: 'win',
      reason: message,
    });
  });
});
