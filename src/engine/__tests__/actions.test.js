import { describe, expect, it } from 'vitest';
import { Assign } from '../instructions.js';
import { Lit } from '../expressions.js';
import { intVar } from '../definitions.js';
import { createLevelModel, getPublicState } from '../runtime.js';
import {
  createEmptyEngineSession,
  EngineActionType,
  reduceEngineSession,
} from '../actions.js';
import { createLevel, Thread } from './helpers/engineTestKit.js';

const setup = () => {
  const levelModel = createLevelModel(createLevel({
    id: 'actions',
    name: 'Actions',
    description: '',
    victoryText: '',
    threads: [Thread('T', [Assign('x', Lit(1))])],
    variables: [intVar('x', 0)],
  }));

  const session = reduceEngineSession(
    createEmptyEngineSession(),
    { type: EngineActionType.LOAD_LEVEL, levelModel }
  );

  return { levelModel, session };
};

describe('engine session actions', () => {
  it('STEP_INSTRUCTION executes an instruction only when thread is not expanded', () => {
    const { levelModel, session } = setup();
    const next = reduceEngineSession(session, {
      type: EngineActionType.STEP_INSTRUCTION,
      tid: 0,
      levelModel,
    });
    const state = getPublicState(levelModel, next.present);

    expect(state.memory.x.value).toBe(1);
    expect(state.threads[0].pc).toEqual([1, 0]);
  });

  it('STEP_SUBSTEP is a no-op when thread is not expanded', () => {
    const { levelModel, session } = setup();
    const next = reduceEngineSession(session, {
      type: EngineActionType.STEP_SUBSTEP,
      tid: 0,
      levelModel,
    });

    expect(next).toBe(session);
    expect(getPublicState(levelModel, next.present).memory.x.value).toBe(0);
  });

  it('STEP_INSTRUCTION is a no-op while thread is expanded', () => {
    const { levelModel, session } = setup();
    const expanded = reduceEngineSession(session, {
      type: EngineActionType.EXPAND,
      tid: 0,
      levelModel,
    });

    const next = reduceEngineSession(expanded, {
      type: EngineActionType.STEP_INSTRUCTION,
      tid: 0,
      levelModel,
    });
    const state = getPublicState(levelModel, next.present);

    expect(next).toBe(expanded);
    expect(state.threads[0].expanded).toBe(true);
    expect(state.threads[0].pc).toEqual([0, 0]);
  });

  it('STEP_SUBSTEP advances exactly one expanded sub-step', () => {
    const { levelModel, session } = setup();
    const expanded = reduceEngineSession(session, {
      type: EngineActionType.EXPAND,
      tid: 0,
      levelModel,
    });

    const afterOne = reduceEngineSession(expanded, {
      type: EngineActionType.STEP_SUBSTEP,
      tid: 0,
      levelModel,
    });
    const state = getPublicState(levelModel, afterOne.present);

    expect(state.memory.x.value).toBe(0);
    expect(state.threads[0].pc).toEqual([0, 1]);
    expect(state.threads[0].expanded).toBe(true);
  });

  it('STEP remains a coarse action that follows current granularity', () => {
    const { levelModel, session } = setup();
    const expanded = reduceEngineSession(session, {
      type: EngineActionType.EXPAND,
      tid: 0,
      levelModel,
    });

    const afterOne = reduceEngineSession(expanded, {
      type: EngineActionType.STEP,
      tid: 0,
      levelModel,
    });
    const afterTwo = reduceEngineSession(afterOne, {
      type: EngineActionType.STEP,
      tid: 0,
      levelModel,
    });
    const state = getPublicState(levelModel, afterTwo.present);

    expect(state.memory.x.value).toBe(1);
    expect(state.threads[0].expanded).toBe(false);
    expect(state.threads[0].pc).toEqual([1, 0]);
  });

  it('UNDO and RESET keep history semantics intact', () => {
    const { levelModel, session } = setup();
    const stepped = reduceEngineSession(session, {
      type: EngineActionType.STEP,
      tid: 0,
      levelModel,
    });
    expect(getPublicState(levelModel, stepped.present).memory.x.value).toBe(1);

    const undone = reduceEngineSession(stepped, {
      type: EngineActionType.UNDO,
      levelModel,
    });
    expect(getPublicState(levelModel, undone.present).memory.x.value).toBe(0);

    const reset = reduceEngineSession(stepped, {
      type: EngineActionType.RESET,
      levelModel,
    });
    expect(getPublicState(levelModel, reset.present).memory.x.value).toBe(0);
    expect(reset.history).toEqual([]);
  });
});
