import { createLevel, Thread, autoIndent, boolVar, intVar } from '../engine/definitions.js';
import { V, Lit, Add, Sub, Eq, Neq, And } from '../engine/expressions.js';
import {
  While, EndWhile, Assign, Flavor, Failure,
  Loop, EndLoop, Inc, If, EndIf,
  ProtectedRegion,
} from '../engine/instructions.js';

export const U1 = createLevel({
  id: '2.1',
  name: '2.1 · After You',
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

export const U2 = createLevel({
  id: '2.2',
  name: '2.2 · Double Entry',
  description: 'Two accounts, one conservation law. A transfer is two writes.',
  briefing: `Two threads transfer funds between shared accounts \`a\` and \`b\`. Thread 1 moves 1 from \`a\` to \`b\`. Thread 2 moves 1 from \`b\` to \`a\`. After each transfer, both audit the books: \`a + b\` must equal 100.

Each write is correct. Each transfer preserves the total. But a transfer is two writes: a debit and a credit. Between them, the total is temporarily wrong.

Your mission: catch the torn transfer. Make the audit fail.

Hint: No expansion needed. The bug is between the instructions, not inside them.`,
  victoryText: 'The audit fired between a debit and its matching credit. The total dipped below 100 for one instruction. Each write was correct, but the pair was not atomic.',
  threads: [
    Thread('Thread 1', autoIndent([
      Loop('run'),
      Assign('a', Sub(V('a'), Lit(1))),
      Assign('b', Add(V('b'), Lit(1))),
      If(Neq(Add(V('a'), V('b')), Lit(100)), 'chk'),
      Failure('AUDIT FAILED', 'Balance mismatch: a + b != 100.'),
      EndIf('chk'),
      EndLoop('run'),
    ])),
    Thread('Thread 2', autoIndent([
      Loop('run'),
      Assign('b', Sub(V('b'), Lit(1))),
      Assign('a', Add(V('a'), Lit(1))),
      If(Neq(Add(V('a'), V('b')), Lit(100)), 'chk'),
      Failure('AUDIT FAILED', 'Balance mismatch: a + b != 100.'),
      EndIf('chk'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    intVar('a', 50),
    intVar('b', 50),
  ],
});

export const U3 = createLevel({
  id: '2.3',
  name: '2.3 · Phantom Tick',
  description: 'Two threads share a counter. Both handlers fired at once.',
  briefing: `Both threads share an \`errors\` counter. Each cycle, both threads:

  1. Increment \`errors\`
  2. Check if it crossed their threshold
  3. If yes, enter the recovery handler

Thread 1 fires at \`errors == 8\`. Thread 2 fires at \`errors == 6\`. They should never fire at the same time.

Previous levels had bugs between instructions. This one has a bug inside one. \`Inc\` is not atomic. Click \`Expand\` to reveal the two-step read-then-write hiding inside.

If two threads both read before either writes, they compute the same new value. One tick is lost.

Your mission: use the lost tick to steer \`errors\` so both thresholds fire in the same cycle.`,
  victoryText: 'Bug reproduced. A phantom tick collapsed two increments into one. Both handlers fired at once.',
  threads: [
    Thread('Thread 1', autoIndent([
      Loop('cycle'),
      Inc('errors'),
      If(Eq(V('errors'), Lit(8)), 'page'),
      ProtectedRegion(),
      EndIf('page'),
      EndLoop('cycle'),
    ])),
    Thread('Thread 2', autoIndent([
      Loop('cycle'),
      Inc('errors'),
      If(Eq(V('errors'), Lit(6)), 'restart'),
      ProtectedRegion(),
      EndIf('restart'),
      EndLoop('cycle'),
    ])),
  ],
  variables: [
    intVar('errors', 0),
  ],
});
