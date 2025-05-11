import { describe, expect, it } from 'vitest';
import { createLevel, Thread } from './helpers/engineTestKit.js';
import { createLevelModel } from '../runtime.js';
import { Lit, V } from '../expressions.js';
import { boolVar, intVar, lockVar } from '../definitions.js';
import {
  Assign,
  Else,
  EndIf,
  EndIfLong,
  EndLoop,
  EndWhile,
  If,
  IfLong,
  Loop,
  Noop,
  While,
} from '../instructions.js';
import { Lock } from '../instructions.js';

const makeLevel = (threads, variables = []) =>
  createLevel({
    id: 'compile-test',
    name: 'Compile Test',
    description: '',
    victoryText: '',
    threads,
    variables,
  });

describe('program compilation and validation', () => {
  it('precomputes jump tables for conditionals and loops', () => {
    const model = createLevelModel(makeLevel(
      [Thread('T', [
        IfLong(Lit(true), 'path'),
        Noop(),
        Else('path'),
        Noop(),
        EndIfLong('path'),
        While(Lit(true), 'spin'),
        Noop(),
        EndWhile('spin'),
        Loop('forever'),
        Noop(),
        EndLoop('forever'),
      ])],
      [boolVar('ready', false)]
    ));

    const jumps = model.compiledPrograms[0];
    expect(jumps.falseJump[0]).toBe(3);
    expect(jumps.skipElse[2]).toBe(4);
    expect(jumps.falseJump[5]).toBe(8);
    expect(jumps.backJump[7]).toBe(5);
    expect(jumps.backJump[10]).toBe(8);
  });

  it('throws a compile error for mismatched block terminators', () => {
    const level = makeLevel(
      [Thread('T', [Noop(), EndIf('missing')])],
      [intVar('x', 0)]
    );

    expect(() => createLevelModel(level)).toThrow(/compile:.*EndIf "missing"/);
  });

  it('throws when IfLong is missing an Else block', () => {
    const level = makeLevel(
      [Thread('T', [IfLong(Lit(true), 'path'), Noop(), EndIfLong('path')])],
      [intVar('x', 0)]
    );

    expect(() => createLevelModel(level)).toThrow(/missing an Else block/);
  });

  it('throws when an instruction references an unknown variable', () => {
    const level = makeLevel(
      [Thread('T', [Assign('missing', Lit(1))])],
      [intVar('x', 0)]
    );

    expect(() => createLevelModel(level)).toThrow(/Unknown variable "missing"/);
  });

  it('throws when an expression references an unknown variable', () => {
    const level = makeLevel(
      [Thread('T', [If(V('missing'), 'gate'), EndIf('gate')])],
      [intVar('x', 0)]
    );

    expect(() => createLevelModel(level)).toThrow(/Unknown variable "missing" in expression/);
  });

  it('throws when lock instructions target a non-lock variable', () => {
    const level = makeLevel(
      [Thread('T', [Lock('x')])],
      [intVar('x', 0)]
    );

    expect(() => createLevelModel(level)).toThrow(/expects a lock variable/);
  });

  it('throws when variables are declared with duplicate names', () => {
    const level = makeLevel(
      [Thread('T', [Noop()])],
      [intVar('x', 0), intVar('x', 1)]
    );

    expect(() => createLevelModel(level)).toThrow(/Duplicate variable name "x"/);
  });

  it('throws when control-flow instructions omit a block name', () => {
    const level = makeLevel(
      [Thread('T', [While(Lit(true), ''), EndWhile('')])],
      [lockVar('m')]
    );

    expect(() => createLevelModel(level)).toThrow(/missing a non-empty block name/);
  });

  it('compiles nested mixed blocks with correct jump targets', () => {
    const model = createLevelModel(makeLevel(
      [Thread('T', [
        IfLong(Lit(true), 'outer'),
        While(Lit(true), 'spin'),
        If(Lit(false), 'gate'),
        Noop(),
        EndIf('gate'),
        EndWhile('spin'),
        Else('outer'),
        Loop('fallback'),
        EndLoop('fallback'),
        EndIfLong('outer'),
      ])],
      [boolVar('ready', false)]
    ));

    const jumps = model.compiledPrograms[0];
    expect(jumps.falseJump[0]).toBe(7); // IfLong -> first else-body instruction
    expect(jumps.skipElse[6]).toBe(9); // Else -> EndIfLong
    expect(jumps.falseJump[1]).toBe(6); // While false -> after EndWhile
    expect(jumps.falseJump[2]).toBe(4); // If false -> EndIf
    expect(jumps.backJump[5]).toBe(1); // EndWhile -> While
    expect(jumps.backJump[8]).toBe(7); // EndLoop -> Loop
  });

  it('emits jump targets that are always within valid instruction bounds', () => {
    const model = createLevelModel(makeLevel(
      [
        Thread('A', [
          IfLong(Lit(true), 'a'),
          If(Lit(false), 'b'),
          EndIf('b'),
          Else('a'),
          While(Lit(true), 'w'),
          EndWhile('w'),
          EndIfLong('a'),
        ]),
        Thread('B', [
          Loop('spin'),
          If(Lit(true), 'gate'),
          EndIf('gate'),
          EndLoop('spin'),
        ]),
      ],
      [lockVar('m')]
    ));

    model.compiledPrograms.forEach((compiledProgram, threadIndex) => {
      const length = model.programs[threadIndex].length;
      compiledProgram.falseJump.forEach((target) => {
        if (target === null) return;
        expect(Number.isInteger(target)).toBe(true);
        expect(target).toBeGreaterThanOrEqual(0);
        expect(target).toBeLessThanOrEqual(length);
      });
      compiledProgram.skipElse.forEach((target) => {
        if (target === null) return;
        expect(Number.isInteger(target)).toBe(true);
        expect(target).toBeGreaterThanOrEqual(0);
        expect(target).toBeLessThan(length);
      });
      compiledProgram.backJump.forEach((target) => {
        if (target === null) return;
        expect(Number.isInteger(target)).toBe(true);
        expect(target).toBeGreaterThanOrEqual(0);
        expect(target).toBeLessThan(length);
      });
    });
  });
});
