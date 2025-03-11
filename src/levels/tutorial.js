import { createLevel, Thread, autoIndent } from '../engine/state.js';
import { boolVar, intVar } from '../engine/variables.js';
import { V, Eq, Lit, Add } from '../engine/expressions.js';
import {
  Flavor, CriticalSection, If, EndIf,
  Assign, Noop,
} from '../engine/instructions.js';

export const T1 = createLevel({
  id: 'T1-Interface',
  name: 'Interface',
  description: 'Learn the basics: step threads and get both into the critical section.',
  briefing:
  `You are the Scheduler. You decide when each thread runs by clicking its Step button.

Your goal is always to expose a bug. Here, that means getting both threads into critical_section() at the same time (a classic race condition).

TIP: You can use the Undo button if you overshoot. The order you step matters.`,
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
  id: 'T2-NonAtomic',
  name: 'Non-Atomic Ops',
  description: 'Assignments look like one step but are secretly two. Exploit the gap.',
  briefing: `Many instructions are NOT atomic. An assignment like x = x + 1 actually does:
  1. Read x into a thread-local register (temp = x + 1)
  2. Write the register back to the global (x = temp)

Another thread can run between these two sub-steps. Click Expand to reveal them.

HOW TO WIN:
1. Expand Probe Alpha's assignment. Step only sub-step 1 (temp = x + 1). x is still 0.
2. Switch to Probe Beta. Expand its assignment. Step sub-step 1 (temp = x + 1 = 1). Both threads now have temp = 1 but x = 0.
3. Step sub-step 2 in Alpha (x = 1). Step sub-step 2 in Beta (x = 1 again — same value).
4. Now if(x == 1) is true in BOTH threads. Step through to both critical sections.

TIP: The key insight — both threads read x = 0 before either writes back.`,
  victoryText: 'Both reads happened before either write, so both if(x == 1) checks passed. This is a textbook read-modify-write race.',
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
