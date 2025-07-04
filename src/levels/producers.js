import { createLevel, createInterlude, Thread, autoIndent, queueVar, semVar, lockVar } from '../engine/definitions.js';
import { SemTryWait, QueueNotEmpty } from '../engine/expressions.js';
import {
  Loop, EndLoop, If, EndIf, Else,
  Flavor, Dequeue, Enqueue, SemRelease, SemWait, Lock, Unlock,
} from '../engine/instructions.js';

export const P1 = createLevel({
  id: '3.1',
  name: '3.1 · Ghost Permit',
  description: 'The semaphore said yes, but the queue said no.',
  briefing:
`A semaphore limits how many threads can access a resource at the same time. Imagine it as a stack of coins.

When a thread wants access, it takes a coin by calling \`sem.tryWait()\`. If there is a coin on the stack, the call takes it and returns \`true\`. If the stack is empty, it returns \`false\`.

When a thread is done, it returns a coin by calling \`sem.release()\`. This adds a coin back to the stack.

This makes semaphores perfect for producer-consumer patterns. The Producer puts a coin on the stack each time it adds a job to the queue. The Consumer takes a coin before pulling a job out. The coin count tracks how many jobs are waiting.

**Your mission:** Make the Consumer dequeue from an empty queue.`,
  victoryText: 'The permit was a ghost. It existed before the item did. Signal-before-data is the classic producer-consumer race: the semaphore and the queue must stay in sync, but nothing enforces that they do.',
  threads: [
    Thread('Thread A (Consumer)', autoIndent([
      Loop('run'),
      If(SemTryWait('sem'), 'got'),
      Dequeue('jobs'),
      Flavor('print(job)'),
      Else('got'),
      Flavor('/* no jobs */'),
      EndIf('got'),
      EndLoop('run'),
    ])),
    Thread('Thread A (Producer)', autoIndent([
      Loop('run'),
      SemRelease('sem'),
      Enqueue('jobs'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    semVar('sem', 0),
    queueVar('jobs', 'Job', 0),
  ],
});

export const P2 = createLevel({
  id: '3.2',
  name: '3.2 · Double Take',
  description: 'Both saw it. Only one can have it.',
  briefing:
`A lock protects the dequeue so threads take turns. But each Consumer checks the queue before locking.

\`tasks.notEmpty()\` returns \`true\` if the queue has items. Both consumers call it independently. If both see an item, both proceed to dequeue. The lock ensures they take turns.

**Your mission:** Make a Consumer dequeue from an empty queue.`,
  victoryText: 'Both saw the item. Neither saw the other looking. Check-then-act is only safe when nothing can change between the check and the act.',
  threads: [
    Thread('Thread A (Producer)', autoIndent([
      Loop('run'),
      Lock('pipe'),
      Enqueue('tasks'),
      Unlock('pipe'),
      EndLoop('run'),
    ])),
    Thread('Thread B (Consumer 1)', autoIndent([
      Loop('run'),
      If(QueueNotEmpty('tasks'), 'has'),
      Lock('pipe'),
      Dequeue('tasks'),
      Unlock('pipe'),
      EndIf('has'),
      EndLoop('run'),
    ])),
    Thread('Thread C (Consumer 2)', autoIndent([
      Loop('run'),
      If(QueueNotEmpty('tasks'), 'has'),
      Lock('pipe'),
      Dequeue('tasks'),
      Unlock('pipe'),
      EndIf('has'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    lockVar('pipe'),
    queueVar('tasks', 'Task', 0),
  ],
});

export const P3 = createLevel({
  id: '3.3',
  name: '3.3 · Tight Grip',
  description: 'The lock was meant to help. It made things worse.',
  briefing:
`The programmer improved the design. A lock protects the queue. If tasks are waiting, the Consumer dequeues immediately. If the queue is empty, it calls \`sem.wait()\` to block until the Producer adds something.

\`sem.wait()\` suspends the thread until another thread calls \`sem.release()\`. Unlike \`tryWait()\` from 3.1, the thread cannot continue — it freezes in place.

The queue starts with one task already loaded. The first dequeue will go smoothly.

**Your mission:** Cause a deadlock.`,
  victoryText: 'The Consumer held the lock and went to sleep. The Producer needed that same lock to wake it up. Holding a resource while waiting for a condition that requires that resource is a recipe for deadlock.',
  threads: [
    Thread('Thread A (Producer)', autoIndent([
      Loop('run'),
      Lock('pipe'),
      Enqueue('tasks'),
      SemRelease('sem'),
      Unlock('pipe'),
      EndLoop('run'),
    ])),
    Thread('Thread B (Consumer)', autoIndent([
      Loop('run'),
      Lock('pipe'),
      If(QueueNotEmpty('tasks'), 'has'),
      Dequeue('tasks'),
      Else('has'),
      SemWait('sem'),
      Dequeue('tasks'),
      EndIf('has'),
      Unlock('pipe'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    lockVar('pipe'),
    semVar('sem', 0),
    queueVar('tasks', 'Task', 1),
  ],
});

export const P4 = createInterlude({
  id: '3.i',
  name: 'Producers & Consumers Overview',
  title: 'Chapter 3: Producers & Consumers',
  body: `A queue connects threads that produce work to threads that consume it. The queue itself is simple. Coordinating access to it is not.

  3.1 Ghost Permit
  The semaphore said an item was ready. The queue was still empty. Releasing the permit before enqueueing the item let the Consumer act on a signal with no substance behind it.

  3.2 Double Take
  Both Consumers checked the queue and saw an item. Both proceeded to dequeue. The lock ensured they took turns, but the check happened outside the lock. By the time the second Consumer entered, the item was gone.

  3.3 Tight Grip
  The lock and the semaphore each worked correctly alone. But the Consumer held the lock while waiting for a permit that only the Producer could grant, and the Producer needed that same lock. Each waited for the other.`,
});
