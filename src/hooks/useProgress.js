import { useCallback, useState } from 'react';

const STORAGE_KEY = 'thread-tangles:solved';

const loadSolved = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY)) || []);
  } catch {
    return new Set();
  }
};

const saveSolved = (set) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));

export function useProgress() {
  const [solvedSet, setSolvedSet] = useState(loadSolved);

  const markSolved = useCallback((levelId) => {
    setSolvedSet((prev) => {
      if (prev.has(levelId)) return prev;
      const next = new Set(prev);
      next.add(levelId);
      saveSolved(next);
      return next;
    });
  }, []);

  const resetProgress = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setSolvedSet(new Set());
  }, []);

  return { solvedSet, markSolved, resetProgress };
}
