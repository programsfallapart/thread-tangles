import { useState, useCallback, useEffect } from 'react';
import { T1, T2, T3, T4 } from '../levels/tutorial.js';
import { U1 } from '../levels/unsync.js';
import { L1, L2, L3 } from '../levels/locks.js';

export const CAMPAIGN = [
  {
    name: '1 — Torn Operations',
    description: 'Learn to schedule threads and exploit non-atomic operations.',
    levels: [T1, T2, T3, T4],
  },
  {
    name: '2 — Temporary Ordering',
    description: 'Algorithms that almost work. Find the interleaving that breaks them.',
    levels: [U1],
  },
  {
    name: '3 — Locks & Deadlocks',
    description: 'Mutual exclusion protects data. But who protects the locks?',
    levels: [L1, L2, L3],
  },
];

const ALL_LEVELS = CAMPAIGN.flatMap((ch) => ch.levels);

function getLevelFromUrl() {
  const id = new URLSearchParams(window.location.search).get('level');
  return ALL_LEVELS.find((l) => l.id === id) ?? null;
}

function setLevelInUrl(id) {
  const url = id ? `/play?level=${encodeURIComponent(id)}` : '/';
  window.history.pushState(null, '', url);
}

export function useNavigation() {
  const [level, setLevel] = useState(getLevelFromUrl);

  useEffect(() => {
    const onPopState = () => setLevel(getLevelFromUrl());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelect = useCallback((lvl) => {
    setLevelInUrl(lvl.id);
    setLevel(lvl);
  }, []);

  const handleBack = useCallback(() => {
    setLevelInUrl(null);
    setLevel(null);
  }, []);

  const currentIndex = ALL_LEVELS.findIndex((l) => l.id === level?.id);
  const nextLevel = currentIndex >= 0 && currentIndex < ALL_LEVELS.length - 1
    ? ALL_LEVELS[currentIndex + 1]
    : null;

  const handleNext = useCallback(() => {
    if (!nextLevel) return;
    setLevelInUrl(nextLevel.id);
    setLevel(nextLevel);
  }, [nextLevel]);

  return { level, handleSelect, handleBack, handleNext: nextLevel ? handleNext : null };
}
