import { createLevel, createInterlude, Thread, autoIndent, lockVar, intVar, boolVar, listVar } from '../engine/definitions.js';
import { V, Lit, Neq, Add, Sub, ListSize } from '../engine/expressions.js';
import {
  Loop, EndLoop, ProtectedRegion, If, EndIf,
  Else, Failure, Assign, ListGet, ListRemoveLast, IfTryLock, Lock, Unlock, AlienCall,
} from '../engine/instructions.js';

export const L1 = createLevel({
  id: '2.1',
  name: '2.1 · Broken Promise',
  description: 'A lock ensures mutual exclusion, but not logical correctness.',
  briefing:
`A lock (mutex) protects code from simultaneous access. At any moment, a lock is either free or held by exactly one thread.

\`lock(mtx)\` acquires the lock. If free, the calling thread takes it and continues. If another thread already holds it, the caller blocks until the lock is released.

\`unlock(mtx)\` releases the lock, allowing a blocked thread to proceed.

Both threads lock the same \`mtx\`. Thread 1 increments both \`x\` and \`y\`, then asserts they are equal. Thread 2 only increments \`x\`.

The lock guarantees no two threads run inside at the same time. But it cannot enforce what each thread does with the shared data. Thread 1 assumes \`x == y\` always holds, because it always increments both together. Thread 2 only increments \`x\`, silently breaking that assumption between lock cycles.

**Your mission:** make Thread 1 observe \`x != y\`.`,
  victoryText: 'Bug reproduced. The lock prevented simultaneous access, but Thread 2 broke the invariant Thread 1 relied on. Mutual exclusion does not guarantee correctness.',
  threads: [
    Thread('Thread 1', autoIndent([
      Loop('run'),
      Lock('mtx'),
      Assign('x', Add(V('x'), Lit(1))),
      Assign('y', Add(V('y'), Lit(1))),
      ProtectedRegion(),
      If(Neq(V('x'), V('y')), 'chk'),
      Failure('INVARIANT VIOLATED', 'An invariant has been broken.'),
      EndIf('chk'),
      Unlock('mtx'),
      EndLoop('run'),
    ])),
    Thread('Thread 2', autoIndent([
      Loop('run'),
      Lock('mtx'),
      Assign('x', Add(V('x'), Lit(1))),
      ProtectedRegion(),
      Unlock('mtx'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    lockVar('mtx'),
    intVar('x', 0),
    intVar('y', 0),
  ],
});

export const L2 = createLevel({
  id: '2.2',
  name: '2.2 · Safe Parts',
  description: 'Thread-safe parts do not make a thread-safe whole.',
  briefing:
`A thread-safe collection uses an internal lock so that each method (e.g. \`size()\`, \`get()\`, \`removeLast()\`) executes atomically. Even if two threads call methods at the same time, one will block until the other finishes. No single method call can be disrupted.

But the lock only protects *one method call at a time*. Thread A uses two calls to implement \`getLast\`: first \`size()\` to compute the last index, then \`get(idx)\` to access it. Between those two calls, the lock is released.

**Your mission:** Make \`list.get(idx)\` throw an out-of-bounds exception.`,
  victoryText: 'The index was computed from a size that changed before the access. Each method was thread-safe; the compound was not. A "thread-safe collection" does not protect multi-step operations.',
  threads: [
    Thread('Thread A (getLast)', autoIndent([
      Assign('idx', Sub(ListSize('list'), Lit(1))),
      ListGet('list', 'idx'),
    ])),
    Thread('Thread B (deleteLast)', autoIndent([
      ListRemoveLast('list'),
    ])),
  ],
  variables: [
    listVar('list', 3),
    intVar('idx', 0),
  ],
});

export const L3 = createLevel({
  id: '2.3',
  name: '2.3 · Locked Gates',
  description: 'Two locks, opposite order, total standstill.',
  briefing:
`A deadlock occurs when every thread is blocked, each waiting for a lock held by another. No thread can make progress. The program freezes forever.

\`tryLock(lockA)\` attempts to acquire \`lockA\` without blocking. If free, it takes the lock and returns \`true\`. If already held, it returns \`false\` immediately and skips the guarded block.

Thread 1 tries to acquire \`lockA\` first, then \`lockB\`. Thread 2 acquires them in the opposite order: \`lockB\` first, then \`lockA\`. The \`ready\` flag lets Thread 2 know when Thread 1 has started.

If both threads each hold one lock and need the other, neither can proceed.

**Your mission:** reproduce the deadlock.`,
  victoryText: 'Deadlock confirmed. Opposite lock ordering is the classic recipe: thread 1 holds lockA and wants lockB, thread 2 holds lockB and wants lockA. Both wait forever.',
  threads: [
    Thread('Thread 1', autoIndent([
      Loop('run'),
      IfTryLock('lockA', 'acq'),
      Assign('ready', Lit(true)),
      Lock('lockB'),
      ProtectedRegion(),
      Unlock('lockB'),
      Unlock('lockA'),
      EndIf('acq'),
      EndLoop('run'),
    ])),
    Thread('Thread 2', autoIndent([
      Loop('run'),
      If(V('ready'), 'go'),
      Lock('lockB'),
      Lock('lockA'),
      ProtectedRegion(),
      Unlock('lockA'),
      Unlock('lockB'),
      EndIf('go'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    lockVar('lockA'),
    lockVar('lockB'),
    boolVar('ready', false),
  ],
});

export const L4 = createLevel({
  id: '2.4',
  name: '2.4 · The Transfer',
  description: 'Same function, reversed arguments, hidden deadlock.',
  briefing:
`Both threads run the same \`transfer(from, to)\` function: lock the source account, withdraw, lock the destination account, deposit, unlock both.

Thread 1 transfers from A to B. Thread 2 transfers from B to A. The function is identical, only the arguments are swapped. But swapping the arguments reverses the lock ordering.

**Your mission:** cause a deadlock.`,
  victoryText: 'The deadlock was not in the code — the function was correct. It was in the data: reversed arguments produced reversed lock ordering. Dynamic lock-ordering deadlocks hide inside symmetric operations.',
  threads: [
    Thread('Thread 1 (Transfer A\u2192B)', autoIndent([
      Loop('run'),
      Lock('acctA'),
      Assign('balA', Sub(V('balA'), Lit(100))),
      Lock('acctB'),
      Assign('balB', Add(V('balB'), Lit(100))),
      ProtectedRegion(),
      Unlock('acctB'),
      Unlock('acctA'),
      EndLoop('run'),
    ])),
    Thread('Thread 2 (Transfer B\u2192A)', autoIndent([
      Loop('run'),
      Lock('acctB'),
      Assign('balB', Sub(V('balB'), Lit(100))),
      Lock('acctA'),
      Assign('balA', Add(V('balA'), Lit(100))),
      ProtectedRegion(),
      Unlock('acctA'),
      Unlock('acctB'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    lockVar('acctA'),
    lockVar('acctB'),
    intVar('balA', 1000),
    intVar('balB', 1000),
  ],
});

export const L5 = createLevel({
  id: '2.5',
  name: '2.5 · The Hidden Path',
  description: 'A fallback path hides a deadly lock ordering.',
  briefing:
`Thread 1 uses \`tryLock\` to attempt \`lockA\`. If it succeeds, it acquires \`lockB\` next, the same order Thread 2 uses. Safe.

But when \`tryLock(lockA)\` fails, Thread 1 falls into the \`else\` branch and acquires \`lockB\` first, then \`lockA\`, the opposite order from Thread 2.

Thread 2 always acquires \`lockA\` first, then \`lockB\`. Under normal conditions, Thread 1 takes the safe path and both threads agree on the ordering.

But if Thread 2 already holds \`lockA\` when Thread 1 arrives, the \`tryLock\` fails. Thread 1 takes the hidden path, and now the two threads acquire locks in opposite order.

**Your mission:** force Thread 1 into the else branch and cause the deadlock.`,
  victoryText: 'The safe path and the fallback path used opposite lock orderings. Under contention, the fallback fired and deadlock followed.',
  threads: [
    Thread('Thread 1', autoIndent([
      Loop('run'),
      IfTryLock('lockA', 'path'),
      Lock('lockB'),
      ProtectedRegion(),
      Unlock('lockB'),
      Unlock('lockA'),
      Else('path'),
      Lock('lockB'),
      Lock('lockA'),
      ProtectedRegion(),
      Unlock('lockA'),
      Unlock('lockB'),
      EndIf('path'),
      EndLoop('run'),
    ])),
    Thread('Thread 2', autoIndent([
      Loop('run'),
      Lock('lockA'),
      Lock('lockB'),
      ProtectedRegion(),
      Unlock('lockB'),
      Unlock('lockA'),
      EndLoop('run'),
    ])),
  ],
  variables: [
    lockVar('lockA'),
    lockVar('lockB'),
  ],
});

export const L6 = createLevel({
  id: '2.6',
  name: '2.6 \u00b7 Alien Call',
  description: 'Two objects, each correctly locked, deadlock through cross-calls.',
  briefing:
`A multiplayer game with two objects: a Player and a Leaderboard. Each object has its own lock to protect its data.

Thread 1 runs \`player.winRound()\`: it locks the Player, updates the score, then calls a method on the Leaderboard.

Thread 2 runs \`board.render()\`: it locks the Board, then calls a method on the Player.

Each method locks only its own object. Each thread shows only one lock. Looks safe.

But those cross-object calls are not just simple lines. They belong to the *other* object. What does that other object do internally?

**Your mission:** cause a deadlock.`,
  victoryText: 'Each object locked itself correctly. The deadlock was invisible from either side — it only appeared in the cross-object calls. These are "alien calls": method invocations whose locking behavior is opaque to the caller.',
  threads: [
    Thread('Thread 1 (Player.winRound)', autoIndent([
      Lock('player'),
      Assign('score', Add(V('score'), Lit(100))),
      AlienCall('board.update(this)', 'board', 'rankings.sort()'),
      Unlock('player'),
    ])),
    Thread('Thread 2 (Board.render)', autoIndent([
      Lock('board'),
      AlienCall('player.getScore()', 'player', 's = player.score'),
      Unlock('board'),
    ])),
  ],
  variables: [
    lockVar('player'),
    lockVar('board'),
    intVar('score', 0),
  ],
});

export const L7 = createInterlude({
  id: '2.i',
  name: 'Locks & Deadlocks Overview',
  title: 'Chapter 2: Locks & Deadlocks',
  body: `A lock guarantees mutual exclusion: only one thread inside at a time. Every level in this chapter used locks correctly in isolation. The bugs were somewhere else.

  2.1 Broken Promise
  The lock prevented simultaneous access, but it could not enforce what each thread did with the data. Thread 2 broke an invariant Thread 1 relied on. Mutual exclusion is not logical correctness.

  2.2 Safe Parts
  Each method on the collection was individually thread-safe. But \`getLast\` needed two calls: \`size()\` then \`get(idx)\`. The lock was released between them, and the world changed. Thread-safe parts do not compose into a thread-safe whole.

  2.3 Locked Gates
  Two threads, two locks, opposite order. Each held one lock and needed the other. Neither could proceed. Classic deadlock from inconsistent lock ordering.

  2.4 The Transfer
  The same \`transfer(from, to)\` function, but with reversed arguments. Swapping the arguments swapped the lock order. The deadlock was not in the code, it was in the data.

  2.5 The Hidden Path
  The safe path and the fallback path used opposite lock orderings. Under normal conditions the safe path ran. Under contention, \`tryLock\` failed, the fallback fired, and the ordering reversed.

  2.6 Alien Call
  Each object locked only its own state. Each thread showed only one lock. But cross-object method calls hid a second lock acquisition inside. The deadlock was invisible from either side. It only appeared when you expanded the alien calls.

The pattern: locks solve the problem from Chapter 1, but introduce a new class of bugs. Deadlocks hide in lock ordering, in data, in fallback paths, and inside opaque method calls.`,
});
