import { createLevel, Thread, autoIndent } from '../engine/state.js';
import { boolVar, intVar } from '../engine/variables.js';
import { V, Lit, Eq } from '../engine/expressions.js';
import {
  While, EndWhile, Assign, Flavor,
  Loop, EndLoop, Inc, If, EndIf,
  CriticalSection,
} from '../engine/instructions.js';

export const U1 = createLevel({
  id: '2.1',
  name: '2.1 · Homemade Lock',
  description: 'A boolean flag as a lock. The logic looks airtight. It isn\'t.',
  briefing: `Both threads share a boolean \`claimed\` and use it as a homemade lock:

  1. Wait until \`claimed == false\`
  2. Set \`claimed = true\`
  3. Enter the critical section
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
      CriticalSection(),
      Assign('claimed', Lit(false)),
    ])),
    Thread('Thread 2', autoIndent([
      While(Eq(V('claimed'), Lit(true)), 'wait'),
      Flavor('/* spin */'),
      EndWhile('wait'),
      Assign('claimed', Lit(true)),
      CriticalSection(),
      Assign('claimed', Lit(false)),
    ])),
  ],
  variables: [
    boolVar('claimed', false),
  ],
});

export const U2 = createLevel({
  id: '2.2',
  name: '2.2 · Phantom Tick',
  description: 'Two threads share a counter. Both handlers fired at once.',
  briefing: `Both threads share an \`errors\` counter. Each cycle, both threads:

  1. Increment \`errors\`
  2. Check if it crossed their threshold
  3. If yes, enter the recovery handler

Thread 1 fires at \`errors == 8\`. Thread 2 fires at \`errors == 6\`. They should never fire at the same time.

But \`Inc\` is not atomic. Click \`Expand\` to see the read-then-write hiding inside.

Your mission: find the interleaving that makes both thresholds fire in the same cycle.`,
  victoryText: 'Bug reproduced. A phantom tick collapsed two increments into one. Both handlers fired at once.',
  threads: [
    Thread('Thread 1', autoIndent([
      Loop('cycle'),
      Inc('errors'),
      If(Eq(V('errors'), Lit(8)), 'page'),
      CriticalSection(),
      EndIf('page'),
      EndLoop('cycle'),
    ])),
    Thread('Thread 2', autoIndent([
      Loop('cycle'),
      Inc('errors'),
      If(Eq(V('errors'), Lit(6)), 'restart'),
      CriticalSection(),
      EndIf('restart'),
      EndLoop('cycle'),
    ])),
  ],
  variables: [
    intVar('errors', 0),
  ],
});
