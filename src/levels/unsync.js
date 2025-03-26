import { createLevel, Thread, autoIndent } from '../engine/state.js';
import { boolVar } from '../engine/variables.js';
import { V, Lit, Eq } from '../engine/expressions.js';
import {
  While, EndWhile, Assign,
  CriticalSection, Flavor,
} from '../engine/instructions.js';

export const U1 = createLevel({
  id: '2.1',
  name: '2.1 · Homemade Lock',
  description: 'A boolean flag guards the protected region — but the check and the set are two separate steps.',
  briefing: `Both threads use \`claimed\` as a homemade lock.
Each thread spins while \`claimed == true\`, sets it to \`true\`, enters the protected region, then resets it to \`false\`.

This looks correct but isn't. The check and the write are two separate steps. Another thread can slip in between them.`,
  victoryText: 'Both threads passed the spin-check before either set claimed = true. A plain boolean is never enough for mutual exclusion.',
  threads: [
    Thread('Thread 1', autoIndent([
      Flavor('request_access()'),
      While(Eq(V('claimed'), Lit(true)), 'wait'),
      Flavor('/* spin */'),
      EndWhile('wait'),
      Assign('claimed', Lit(true)),
      CriticalSection(),
      Assign('claimed', Lit(false)),
    ])),
    Thread('Thread 2', autoIndent([
      Flavor('request_access()'),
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
