import { createLevel, createPlaceholder, Thread, autoIndent, boolVar, intVar, lockVar, queueVar } from '../engine/definitions.js';
import { V, Lit, Eq, And, QueueIsEmpty } from '../engine/expressions.js';
import {
  While, EndWhile, Assign, Flavor,
  Loop, EndLoop, ProtectedRegion,
  Lock, Unlock, CondWait, CondSignalAll,
  If, EndIf, Dequeue, Enqueue,
} from '../engine/instructions.js';

export const U2 = createLevel({
  id: '4.2',
  name: '4.2 · Lost Signal',
  description: 'Two consumers, one producer, one condition variable. Signals vanish',
  briefing: `A producer-consumer system uses a condition variable to coordinate access to a shared queue.

Two consumer threads each:

  1. Acquire the lock
  2. Check if the queue is empty with \`if\`
  3. If empty, call \`mtx.wait()\` to sleep until signaled
  4. Dequeue an item
  5. Release the lock

A single producer thread:

  1. Acquires the lock
  2. Enqueues one item
  3. Signals the condition variable to wake a waiter
  4. Releases the lock

**Your mission:** Find the interleaving where a consumer dequeues from an empty queue.`,
  victoryText: 'The bug is subtle: \`if\` checks the condition only once. After being woken, a consumer assumes the queue is non-empty without re-checking. Another thread may have consumed the item first. Always re-check in a loop.',
  threads: [
    Thread('Thread A (Consumer 1)', autoIndent([
      Loop('run'),
      Lock('mtx'),
      If(QueueIsEmpty('queue'), 'empty'),
      CondWait('mtx'),
      EndIf('empty'),
      Dequeue('queue'),
      Unlock('mtx'),
      EndLoop('run'),
    ])),
    Thread('Thread B (Consumer 2)', autoIndent([
      Loop('run'),
      Lock('mtx'),
      If(QueueIsEmpty('queue'), 'empty'),
      CondWait('mtx'),
      EndIf('empty'),
      Dequeue('queue'),
      Unlock('mtx'),
      EndLoop('run'),
    ])),
    Thread('Thread C (Producer)', autoIndent([
      Loop('run'),
      Lock('mtx'),
      Enqueue('queue'),
      CondSignalAll('mtx'),
      Unlock('mtx'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    lockVar('mtx'),
    queueVar('queue', 'Queue<int>', 0),
  ],
});

export const U3 = createPlaceholder({
  id: '4.3',
  name: '4.3 · The Dining Table (coming soon)',
  description: 'Three philosophers, three forks. Circular deadlock awaits',
});

export const U4 = createPlaceholder({
  id: '4.i',
  name: 'Epilogue (coming soon)',
  description: 'The final word on concurrency',
});

export const U1 = createLevel({
  id: '4.1',
  name: '4.1 · After You',
  description: 'Two threads, two flags, one turn variable. Almost safe',
  briefing: `Two threads try to protect a critical section using a broken implementation of Peterson's algorithm.

Each thread:

  1. Raises its own flag to signal "I want to enter"
  2. Sets \`turn\` to the other thread's number to yield priority
  3. Spins while the other's flag is up AND \`turn\` points away

If both flags are up, \`turn\` breaks the tie: whoever wrote it last yielded, so the other goes first.

The implementation has a subtle bug. Find the interleaving that puts both threads inside the protected region.`,
  victoryText: 'The bug: setting turn before raising the flag leaves a window where intent is invisible. In the correct Peterson\'s algorithm, you raise your flag first, then set turn.',
  threads: [
    Thread('Thread 1', autoIndent([
      Loop('run'),
      Assign('turn', Lit(2)),
      Assign('flag1', Lit(true)),
      While(And(Eq(V('flag2'), Lit(true)), Eq(V('turn'), Lit(2))), 'wait'),
      Flavor('/* spin */'),
      EndWhile('wait'),
      ProtectedRegion(),
      Assign('flag1', Lit(false)),
      EndLoop('run'),
    ])),
    Thread('Thread 2', autoIndent([
      Loop('run'),
      Assign('turn', Lit(1)),
      Assign('flag2', Lit(true)),
      While(And(Eq(V('flag1'), Lit(true)), Eq(V('turn'), Lit(1))), 'wait'),
      Flavor('/* spin */'),
      EndWhile('wait'),
      ProtectedRegion(),
      Assign('flag2', Lit(false)),
      EndLoop('run'),
    ])),
  ],
  variables: [
    boolVar('flag1', false),
    boolVar('flag2', false),
    intVar('turn', 0),
  ],
});
