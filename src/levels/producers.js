import { createLevel, Thread, autoIndent, queueVar, semVar } from '../engine/definitions.js';
import { SemTryWait } from '../engine/expressions.js';
import {
  Loop, EndLoop, If, EndIf, Else,
  Flavor, Dequeue, Enqueue, SemRelease,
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
  victoryText: 'The permit was a ghost — it existed before the item did. Signal-before-data is the classic producer-consumer race: the semaphore and the queue must stay in sync, but nothing enforces that they do.',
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
