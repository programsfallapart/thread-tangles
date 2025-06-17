import { createLevel, createInterlude, Thread, autoIndent, intVar, objVar } from '../engine/definitions.js';
import { V, Lit, Add, Eq, Neq, Gte, And } from '../engine/expressions.js';
import {
  Assign, Create, Inc, If, EndIf, While, EndWhile,
  Flavor, Failure, ProtectedRegion,
} from '../engine/instructions.js';

export const T1 = createLevel({
  id: '1.1',
  name: '1.1 · Phantom Tick',
  description: 'Two threads share a counter, one handler protocol',
  briefing: `Threads run concurrently. On one core the OS time-slices them; on multiple cores they truly run in parallel. Either way, operations like \`x = x + 1\` aren't atomic — they break into multiple memory steps that can overlap across threads, and that's where bugs hide.

In this game, you play the scheduler. Each [Step] button advances one thread by one instruction. The sequence you choose is called an interleaving:

  T1: ──■─────■──■──     ■ = one step
  T2: ─────■────────■─
time: ──────────────────→

Two error-handler threads share an \`errors\` counter (starting at 4). Both fire when \`errors\` hits 5. The protocol: exactly one handler should respond per threshold crossing.

Each thread increments \`errors\`, then checks if \`errors == 5\`. If yes, it enters the recovery handler.

Try stepping both threads normally. One sees 5, the other overshoots to 6. You can't make both see 5 this way.

Now try something different. The operation \`++\` is not atomic. Click [Expand] to reveal the two-step read-then-write hiding inside. If both threads read before either writes, they compute the same new value. One increment is lost — a phantom tick.

**Your mission:** Make both handlers respond to the same threshold crossing.`,
  victoryText: 'A phantom tick collapsed two increments into one. Both handlers saw errors == 5 and fired simultaneously.',
  threads: [
    Thread('Thread A', autoIndent([
      Inc('errors'),
      If(Eq(V('errors'), Lit(5)), 'fire'),
      ProtectedRegion(),
      EndIf('fire'),
    ])),
    Thread('Thread B', autoIndent([
      Inc('errors'),
      If(Eq(V('errors'), Lit(5)), 'fire'),
      ProtectedRegion(),
      EndIf('fire'),
    ])),
  ],
  variables: [
    intVar('errors', 4),
  ],
});

export const T2 = createLevel({
  id: '1.2',
  name: '1.2 · The Singleton',
  description: 'Two threads, one lazy init, zero protection',
  briefing: `The program is supposed to create a shared singleton. It checks if \`instance\` is null, then creates a \`new Instance()\`. A \`created\` counter tracks how many objects were actually allocated. If it reaches 2, the system raises an error.

**Your mission:** Trigger the double initialization.`,
  victoryText: 'Both threads saw instance == null before either could write it. Checking a variable and acting on the result are two separate steps — anything can happen in between.',
  threads: [
    Thread('Thread A', autoIndent([
      If(Eq(V('instance'), Lit(null)), 'chk'),
      Create('instance'),
      Assign('created', Add(V('created'), Lit(1))),
      EndIf('chk'),
      If(Gte(V('created'), Lit(2)), 'fail'),
      Failure('DOUBLE INIT', 'Two instances were created.'),
      EndIf('fail'),
    ])),
    Thread('Thread B', autoIndent([
      If(Eq(V('instance'), Lit(null)), 'chk'),
      Create('instance'),
      Assign('created', Add(V('created'), Lit(1))),
      EndIf('chk'),
      If(Gte(V('created'), Lit(2)), 'fail'),
      Failure('DOUBLE INIT', 'Two instances were created.'),
      EndIf('fail'),
    ])),
  ],
  variables: [
    objVar('instance', 'Instance'),
    intVar('created', 0),
  ],
});

export const T3 = createLevel({
  id: '1.3',
  name: '1.3 · Stale Cache',
  description: 'Two writers, one cache, a verifier that catches the mismatch',
  briefing: `Two service threads share a cache with two variables: \`lastInput\` and \`lastOutput\`. Service A caches factorial(6) = 720. Service B caches factorial(4) = 24.

Each service:

  1. Writes its input to \`lastInput\`
  2. Computes the result
  3. Writes its output to \`lastOutput\`

A verifier thread spins until the cache is populated, then checks: does \`lastOutput\` actually match \`lastInput\`?

The programmer assumes each service writes both variables together. But there is no atomic "write both" operation. If two services interleave their writes, the cache can hold one service's input paired with the other's output.

**Your mission:** Make the verifier observe an inconsistent cache.`,
  victoryText: 'The cache held one thread\'s input paired with another thread\'s output. Two variables that form an invariant must be updated atomically. Without that, interleaved writes produce a state that should never exist.',
  threads: [
    Thread('Thread A', autoIndent([
      Assign('lastInput', Lit(6)),
      Flavor('compute(6)'),
      Assign('lastOutput', Lit(720)),
    ])),
    Thread('Thread B', autoIndent([
      Assign('lastInput', Lit(4)),
      Flavor('compute(4)'),
      Assign('lastOutput', Lit(24)),
    ])),
    Thread('Verifier', autoIndent([
      While(Eq(V('lastOutput'), Lit(0)), 'wait'),
      Flavor('/* spin */'),
      EndWhile('wait'),
      If(And(Eq(V('lastInput'), Lit(6)), Neq(V('lastOutput'), Lit(720))), 'chk1'),
      Failure('STALE CACHE', 'Cache says input 6 but output is not 720.'),
      EndIf('chk1'),
      If(And(Eq(V('lastInput'), Lit(4)), Neq(V('lastOutput'), Lit(24))), 'chk2'),
      Failure('STALE CACHE', 'Cache says input 4 but output is not 24.'),
      EndIf('chk2'),
    ])),
  ],
  variables: [
    intVar('lastInput', 0),
    intVar('lastOutput', 0),
  ],
});

export const T4 = createInterlude({
  id: '1.i',
  name: 'Torn Operations Overview',
  title: 'Chapter 1: Torn Operations',
  body: `Every bug in this chapter had the same shape: operations that needed to happen together were torn apart by a context switch.

The gap was hiding in three different places:

  1.1 Phantom Tick
  Inside a single expression. \`errors++\` looks atomic, but it reads, computes, then writes. A second thread can slip between the read and the write, and one increment vanishes.

  1.2 The Singleton
  Between a condition and its action. \`if (instance == null)\` and \`instance = new Instance()\` are two steps. Both threads can pass the check before either acts on it.

  1.3 Stale Cache
  Between two related writes. \`lastInput\` and \`lastOutput\` form a pair, but updating them is two separate operations. When writers interleave, the final state is a combination that no single writer produced.

The fix for all three is the same idea: make the compound operation atomic. The next chapters explore the tools that do this, and what happens when those tools are used incorrectly.`,
});
