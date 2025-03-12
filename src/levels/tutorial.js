import { createLevel, Thread, autoIndent } from '../engine/state.js';
import { boolVar, intVar } from '../engine/variables.js';
import { V, Eq, Lit, Add } from '../engine/expressions.js';
import {
  Flavor, CriticalSection, If, EndIf,
  Assign, Noop,
} from '../engine/instructions.js';

export const T1 = createLevel({
  id: '1.1',
  name: '1.1 · First Contact',
  description: 'Step the two threads and get both into the critical section at the same time.',
  briefing:
`You are the Scheduler. You decide when each thread runs by clicking its Step button.

Your goal is always to expose a bug. Here, that means getting both threads into
critical_section() at the same time (a classic race condition).

TIP: Use Undo if you overshoot. The order you step matters. Good luck !`,
  victoryText: 'Both threads entered the critical section simultaneously. That is a data race — the program is not thread-safe.',
  threads: [
    Thread('Probe Alpha', autoIndent([
      Flavor('work()'),
      CriticalSection(),
      Flavor('work()'),
    ])),
    Thread('Probe Beta', autoIndent([
      If(V('ready'), 'guard'),
      CriticalSection(),
      EndIf('guard'),
    ])),
  ],
  variables: [
    boolVar('ready', true),
  ],
});

export const T2 = createLevel({
  id: '1.2',
  name: '1.2 · Non-Atomic Ops',
  description: 'Assignments look like one step but are secretly two. Exploit the gap between read and write.',
  briefing:
`Many instructions are NOT atomic. An assignment like x = x + 1 actually does:
1. step A : read x into a thread-local register:  temp = x + 1
2. step B : write the register back to the global: x = temp

Another thread can run between A and B.

Click Expand on any assignment to reveal both sub-steps.`,
  victoryText: 'Both reads happened before either write — both if(x == 1) checks passed. Textbook read-modify-write race.',
  threads: [
    Thread('Probe Alpha', autoIndent([
      Assign('x', Add(V('x'), Lit(1))),
      If(Eq(V('x'), Lit(1)), 'chkA'),
      CriticalSection(),
      EndIf('chkA'),
    ])),
    Thread('Probe Beta', autoIndent([
      Noop(),
      Assign('x', Add(V('x'), Lit(1))),
      If(Eq(V('x'), Lit(1)), 'chkB'),
      CriticalSection(),
      EndIf('chkB'),
    ])),
  ],
  variables: [
    intVar('x', 0),
  ],
});
