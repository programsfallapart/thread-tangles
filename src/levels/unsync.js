import { createLevel, Thread, autoIndent, boolVar, intVar } from '../engine/definitions.js';
import { V, Lit, Eq, And } from '../engine/expressions.js';
import {
  While, EndWhile, Assign, Flavor,
  Loop, EndLoop, ProtectedRegion,
} from '../engine/instructions.js';

export const U1 = createLevel({
  id: '3.1',
  name: '3.1 · After You',
  description: 'Two threads, two flags, one turn variable. Almost safe',
  briefing: `Two threads try to protect a critical section using a broken implementation of Peterson's algorithm.

Each thread:

  1. Raises its own flag to signal "I want to enter"
  2. Sets \`turn\` to the other thread's number to yield priority
  3. Spins while the other's flag is up AND \`turn\` points away

If both flags are up, \`turn\` breaks the tie: whoever wrote it last yielded, so the other goes first.

The implementation has a subtle bug. Find the interleaving that puts both threads inside the protected region.`,
  victoryText: 'The bug: setting turn before raising the flag leaves a window where intent is invisible. In the correct Peterson\'s algorithm, you raise your flag first, then set turn.',
  threads: [
    Thread('Thread 1', autoIndent([
      Loop('run'),
      Assign('turn', Lit(2)),
      Assign('flag1', Lit(true)),
      While(And(Eq(V('flag2'), Lit(true)), Eq(V('turn'), Lit(2))), 'wait'),
      Flavor('/* spin */'),
      EndWhile('wait'),
      ProtectedRegion(),
      Assign('flag1', Lit(false)),
      EndLoop('run'),
    ])),
    Thread('Thread 2', autoIndent([
      Loop('run'),
      Assign('turn', Lit(1)),
      Assign('flag2', Lit(true)),
      While(And(Eq(V('flag1'), Lit(true)), Eq(V('turn'), Lit(1))), 'wait'),
      Flavor('/* spin */'),
      EndWhile('wait'),
      ProtectedRegion(),
      Assign('flag2', Lit(false)),
      EndLoop('run'),
    ])),
  ],
  variables: [
    boolVar('flag1', false),
    boolVar('flag2', false),
    intVar('turn', 0),
  ],
});
