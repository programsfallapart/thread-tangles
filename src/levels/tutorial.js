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
  description: 'Step through two threads until both are at the critical section simultaneously.',
  victoryText: 'Well done! You triggered the race. Move to the next tutorial to learn about non-atomic operations.',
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
  description:
    'Assignments are not atomic. Expand one in each thread and interleave them so both branches enter the critical section with x == 1.',
  victoryText: 'Excellent! You exploited the non-atomic read-modify-write split. Carry on.',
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
