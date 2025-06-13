import { useState, useCallback, useEffect } from 'react';
import { ALL_LEVELS } from '../levels/campaign.js';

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
