import { T1, T2, T3, T4 } from './tutorial.js';
import { U1, U2, U3, U4 } from './unsync.js';
import { L1, L2, L3, L4, L5, L6, L7 } from './locks.js';
import { P1, P2, P3, P4 } from './producers.js';

export const CAMPAIGN = [
  {
    name: '1 — Torn Operations',
    description: 'Learn to schedule threads and exploit non-atomic operations.',
    levels: [T1, T2, T3, T4],
  },
  {
    name: '2 — Locks & Deadlocks',
    description: 'Mutual exclusion protects data. But who protects the locks?',
    levels: [L1, L2, L3, L4, L5, L6, L7],
  },
  {
    name: '3 — Producers & Consumers',
    description: 'One thread fills the pipe. Another drains it. Timing is everything.',
    levels: [P1, P2, P3, P4],
  },
  {
    name: '4 — Convergence',
    description: 'Everything you learned, combined. Find the interleaving that breaks them.',
    levels: [U1, U2, U3, U4],
  },
];

export const ALL_LEVELS = CAMPAIGN.flatMap((ch) => ch.levels);
