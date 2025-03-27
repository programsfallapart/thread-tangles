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
  description: 'A boolean flag guards the protected region — but the check and the set are two separate steps.',
  briefing: `Both threads use \`claimed\` as a homemade lock.
Each thread spins while \`claimed == true\`, sets it to \`true\`, enters the protected region, then resets it to \`false\`.

Read it as: wait until free, grab it, work, release.

This looks correct but isn't. The check and the write are two separate steps. Another thread can slip in between them.`,
  victoryText: 'Both threads passed the spin-check before either set claimed = true. A plain boolean is never enough for mutual exclusion.',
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
  description: 'Two threads increment a shared score and enter when it hits their target — but Inc is not atomic.',
  briefing: `Both threads share \`score\`. Each loop they call \`Inc(score)\`, then check if it matches their target.

\`Inc\` is not atomic — press \`Expand\` to reveal its two sub-steps: read \`score\` into a temp register, then write it back incremented.

If two threads both read before either writes, they each compute the same new value. \`score\` advances by 1 instead of 2 — one tick is lost.

Thread 1 enters when \`score == 8\`.
Thread 2 enters when \`score == 6\`.

Use the lost tick to steer \`score\` into a state where both checks pass in the same round.`,
  victoryText: 'A lost increment let both threads reach their targets without ever stepping on each other — non-atomic read-modify-write is not safe.',
  threads: [
    Thread('Thread 1', autoIndent([
      Loop('run'),
      Inc('score'),
      If(Eq(V('score'), Lit(8)), 'chk1'),
      CriticalSection(),
      EndIf('chk1'),
      EndLoop('run'),
    ])),
    Thread('Thread 2', autoIndent([
      Loop('run'),
      Inc('score'),
      If(Eq(V('score'), Lit(6)), 'chk2'),
      CriticalSection(),
      EndIf('chk2'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    intVar('score', 0),
  ],
});
