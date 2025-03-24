import { createLevel, Thread, autoIndent } from '../engine/state.js';
import { intVar } from '../engine/variables.js';
import { V, Eq, Lit, Add } from '../engine/expressions.js';
import { Flavor, CriticalSection, If, EndIf, Assign } from '../engine/instructions.js';

export const T1 = createLevel({
  id: '1.1',
  name: '1.1 · First Contact',
  description: 'Get both threads into the protected region at the same time.',
  briefing:
`The \`protected_region()\` is a guarded territory. Only one thread should be inside at a time.

Your objective: break that rule.`,
  victoryText: 'Both threads inside the protected region at once. This is a data race. The program is not thread-safe.',
  threads: [
    Thread('Thread 1', autoIndent([
      Flavor('initialize()'),
      CriticalSection(),
    ])),
    Thread('Thread 2', autoIndent([
      Flavor('initialize()'),
      CriticalSection(),
    ])),
  ],
  variables: [],
});

export const T2 = createLevel({
  id: '1.2',
  name: '1.2 · Non-Atomic Ops',
  description: 'Assignments look like one step but are secretly two. Exploit the gap between read and write.',
  briefing:
`Assignments are NOT atomic. At the CPU level, \`count = count + 1\` compiles to two memory operations:
  step A  read:  \`temp = count + 1\`
  step B  write: \`count = temp\`

If two threads both run step A before either runs step B, they both read the same stale value of \`count\`.

Click \`Expand\` on an assignment to reveal both sub-steps.`,
  victoryText: 'Both reads happened before either write. Both if(count == 1) checks passed. Textbook read-modify-write race.',
  threads: [
    Thread('Thread 1', autoIndent([
      Assign('count', Add(V('count'), Lit(1))),
      If(Eq(V('count'), Lit(1)), 'gate'),
      CriticalSection(),
      EndIf('gate'),
    ])),
    Thread('Thread 2', autoIndent([
      Flavor('prepare()'),
      Assign('count', Add(V('count'), Lit(1))),
      If(Eq(V('count'), Lit(1)), 'gate'),
      CriticalSection(),
      EndIf('gate'),
    ])),
  ],
  variables: [
    intVar('count', 0),
  ],
});
