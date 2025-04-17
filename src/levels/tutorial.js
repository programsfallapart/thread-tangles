import { createLevel, Thread, autoIndent } from '../engine/state.js';
import { intVar } from '../engine/sharedVars.js';
import { V, Eq, Lit, Add } from '../engine/expressions.js';
import { Flavor, ProtectedRegion, If, EndIf, Assign } from '../engine/instructions.js';

export const T1 = createLevel({
  id: '1.1',
  name: '1.1 · First Contact',
  description: 'Learn the basics. Two threads, a shared counter, and a guard that isn\'t as tight as it looks.',
  briefing:
`Threads run concurrently. On one core the OS time-slices them. On multiple cores they run in true parallel, but only one thread can access a memory address at a time. Either way, the order is unpredictable.

In this game, you play the scheduler. Each \`Step\` button advances one thread by one instruction. The sequence of steps you choose across threads is called an interleaving:

  T1: ──■─────■──■──     ■ = one step
  T2: ─────■────────■─
  time ──────────────────→

A protected region is code that assumes only one thread is inside at a time. If two threads are in it simultaneously, the program has a concurrency bug. 

Each thread increments \`count\` then checks \`if (count == 1)\` to enter the protected region. Only one should ever pass.

But \`count = count + 1\` is not atomic. Click \`Expand\` to reveal the two-step read-then-write hiding inside.

Your mission: find the interleaving that reproduces the bug.`,
  victoryText: 'Bug reproduced. Both reads saw count == 0, both writes set count = 1, both guards passed.',
  threads: [
    Thread('Thread 1', autoIndent([
      Flavor('prepare()'),
      Assign('count', Add(V('count'), Lit(1))),
      If(Eq(V('count'), Lit(1)), 'gate'),
      ProtectedRegion(),
      EndIf('gate'),
    ])),
    Thread('Thread 2', autoIndent([
      Flavor('prepare()'),
      Assign('count', Add(V('count'), Lit(1))),
      If(Eq(V('count'), Lit(1)), 'gate'),
      ProtectedRegion(),
      EndIf('gate'),
    ])),
  ],
  variables: [
    intVar('count', 0),
  ],
});
