import { createLevel, Thread, autoIndent } from '../engine/state.js';
import { boolVar, intVar } from '../engine/sharedVars.js';
import { V, Lit, Add, Sub, Eq, Neq } from '../engine/expressions.js';
import {
  While, EndWhile, Assign, Flavor, Failure,
  Loop, EndLoop, Inc, If, EndIf,
  ProtectedRegion,
} from '../engine/instructions.js';

export const U1 = createLevel({
  id: '2.1',
  name: '2.1 · Homemade Lock',
  description: 'A boolean flag as a lock. The logic looks airtight. It isn\'t.',
  briefing: `Both threads share a boolean \`claimed\` and use it as a homemade lock:

  1. Wait until \`claimed == false\`
  2. Set \`claimed = true\`
  3. Enter the protected region
  4. Set \`claimed = false\`

Only one thread should ever be inside.

But the check and the set are two separate steps. The scheduler can switch threads between them.

Your mission: find the interleaving that lets both threads through.`,
  victoryText: 'Bug reproduced. Both threads passed the spin-check before either set claimed = true. A boolean is never enough.',
  threads: [
    Thread('Thread 1', autoIndent([
      While(Eq(V('claimed'), Lit(true)), 'wait'),
      Flavor('/* spin */'),
      EndWhile('wait'),
      Assign('claimed', Lit(true)),
      ProtectedRegion(),
      Assign('claimed', Lit(false)),
    ])),
    Thread('Thread 2', autoIndent([
      While(Eq(V('claimed'), Lit(true)), 'wait'),
      Flavor('/* spin */'),
      EndWhile('wait'),
      Assign('claimed', Lit(true)),
      ProtectedRegion(),
      Assign('claimed', Lit(false)),
    ])),
  ],
  variables: [
    boolVar('claimed', false),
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
