import { createLevel, Thread, autoIndent } from '../engine/state.js';
import { objVar, intVar, boolVar } from '../engine/variables.js';
import { V, Lit, Neq, Add, MonTryEnter } from '../engine/expressions.js';
import {
  Loop, EndLoop, CriticalSection, If, EndIf,
  IfLong, Else, EndIfLong, Failure, Assign,
} from '../engine/instructions.js';
import { MonEnter, MonExit } from '../engine/sync.js';

export const L1 = createLevel({
  id: '3.1',
  name: '3.1 · Smoke and Mirrors',
  description: 'A lock ensures mutual exclusion, but not logical correctness.',
  briefing:
`A lock (mutex) protects code from simultaneous access. At any moment, a lock is either free or held by exactly one thread.

\`lock(mtx)\` acquires the lock. If free, the calling thread takes it and continues. If another thread already holds it, the caller blocks until the lock is released.

\`unlock(mtx)\` releases the lock, allowing a blocked thread to proceed.

Both threads lock the same \`mtx\`. Thread 1 increments both \`x\` and \`y\`, then asserts they are equal. Thread 2 only increments \`x\`.

The lock guarantees no two threads run inside at the same time. But it cannot enforce what each thread does with the shared data. Thread 1 assumes \`x == y\` always holds, because it always increments both together. Thread 2 only increments \`x\`, silently breaking that assumption between lock cycles.

Your mission: make Thread 1 observe \`x != y\`.`,
  victoryText: 'Bug reproduced. The lock prevented simultaneous access, but Thread 2 broke the invariant Thread 1 relied on. Mutual exclusion does not guarantee correctness.',
  threads: [
    Thread('Thread 1', autoIndent([
      Loop('run'),
      MonEnter('mtx'),
      Assign('x', Add(V('x'), Lit(1))),
      Assign('y', Add(V('y'), Lit(1))),
      CriticalSection(),
      If(Neq(V('x'), V('y')), 'chk'),
      Failure('INVARIANT VIOLATED', 'An invariant has been broken.'),
      EndIf('chk'),
      MonExit('mtx'),
      EndLoop('run'),
    ])),
    Thread('Thread 2', autoIndent([
      Loop('run'),
      MonEnter('mtx'),
      Assign('x', Add(V('x'), Lit(1))),
      CriticalSection(),
      MonExit('mtx'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    objVar('mtx'),
    intVar('x', 0),
    intVar('y', 0),
  ],
});

export const L2 = createLevel({
  id: '3.2',
  name: '3.2 · Crossfire',
  description: 'Two threads, two locks, one impossible wait.',
  briefing:
`A deadlock occurs when all threads wait for locks held by each other.

Thread 1 acquires \`door1\` then tries to acquire \`door2\`.
Thread 2 acquires \`door2\` then tries to acquire \`door1\`.

If each thread holds one lock and waits for the other, neither can ever proceed.

Cause this deadlock to win.`,
  victoryText: 'Classic deadlock: each thread held one lock and waited for the other. Neither could ever proceed.',
  threads: [
    Thread('Thread 1', autoIndent([
      MonEnter('door1'),
      MonEnter('door2'),
      CriticalSection(),
      MonExit('door1'),
      MonExit('door2'),
    ])),
    Thread('Thread 2', autoIndent([
      MonEnter('door2'),
      MonEnter('door1'),
      CriticalSection(),
      MonExit('door2'),
      MonExit('door1'),
    ])),
  ],
  variables: [
    objVar('door1'),
    objVar('door2'),
  ],
});

export const L3 = createLevel({
  id: '3.3',
  name: '3.3 · Triple Knot',
  description: 'Three locks, a flag, and a hidden deadlock.',
  briefing:
`\`Monitor.TryEnter(lk)\` tries to acquire \`lk\` without blocking.
If free, it locks and returns \`true\`. If taken, it returns \`false\` immediately.

Locks are reentrant: a thread that already holds \`lk\` can enter it again and succeed.
The lock only fully releases when \`Monitor.Exit\` is called as many times as it was entered.

Two threads, three locks, one boolean flag. Find the deadlock.`,
  victoryText: 'The first thread accumulated lock entries without matching exits, starving the second. Combined with mismatched lock ordering, a deadlock formed.',
  threads: [
    Thread('Thread 1', autoIndent([
      Loop('run'),
      IfLong(MonTryEnter('lk1'), 'branch'),
      MonEnter('lk3'),
      MonEnter('lk1'),
      CriticalSection(),
      MonExit('lk1'),
      MonEnter('lk2'),
      Assign('signal', Lit(false)),
      MonExit('lk2'),
      MonExit('lk3'),
      Else('branch'),
      MonEnter('lk2'),
      Assign('signal', Lit(true)),
      MonExit('lk2'),
      EndIfLong('branch'),
      EndLoop('run'),
    ])),
    Thread('Thread 2', autoIndent([
      Loop('run'),
      IfLong(V('signal'), 'branch'),
      MonEnter('lk2'),
      MonEnter('lk1'),
      Assign('signal', Lit(false)),
      CriticalSection(),
      MonExit('lk1'),
      MonEnter('lk2'),
      Else('branch'),
      MonEnter('lk1'),
      Assign('signal', Lit(false)),
      MonExit('lk1'),
      EndIfLong('branch'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    objVar('lk1'),
    objVar('lk2'),
    objVar('lk3'),
    boolVar('signal', false),
  ],
});
