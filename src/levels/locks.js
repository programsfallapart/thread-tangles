import { createLevel, Thread, autoIndent } from '../engine/state.js';
import { objVar, intVar, boolVar } from '../engine/variables.js';
import { V, Lit, Neq, Add, MonTryEnter } from '../engine/expressions.js';
import {
  Loop, EndLoop, CriticalSection, If, EndIf,
  Failure, Assign,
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
  name: '3.2 · Crossed Swords',
  description: 'Two locks, opposite order, total standstill.',
  briefing:
`A deadlock occurs when every thread is blocked, each waiting for a lock held by another. No thread can make progress. The program freezes forever.

\`tryLock(lockA)\` attempts to acquire \`lockA\` without blocking. If free, it takes the lock and returns \`true\`. If already held, it returns \`false\` immediately and skips the guarded block.

Thread 1 tries to acquire \`lockA\` first, then \`lockB\`. Thread 2 acquires them in the opposite order: \`lockB\` first, then \`lockA\`. The \`ready\` flag lets Thread 2 know when Thread 1 has started.

If both threads each hold one lock and need the other, neither can proceed.

Your mission: cause the deadlock.`,
  victoryText: 'Deadlock confirmed. Opposite lock ordering is the classic recipe: thread 1 holds lockA and wants lockB, thread 2 holds lockB and wants lockA. Both wait forever.',
  threads: [
    Thread('Thread 1', autoIndent([
      Loop('run'),
      If(MonTryEnter('lockA'), 'acq'),
      Assign('ready', Lit(true)),
      MonEnter('lockB'),
      CriticalSection(),
      MonExit('lockB'),
      MonExit('lockA'),
      EndIf('acq'),
      EndLoop('run'),
    ])),
    Thread('Thread 2', autoIndent([
      Loop('run'),
      If(V('ready'), 'go'),
      MonEnter('lockB'),
      MonEnter('lockA'),
      CriticalSection(),
      MonExit('lockA'),
      MonExit('lockB'),
      EndIf('go'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    objVar('lockA'),
    objVar('lockB'),
    boolVar('ready', false),
  ],
});
