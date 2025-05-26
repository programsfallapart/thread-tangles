import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'thread-tangles:theme';

const getStoredTheme = () => localStorage.getItem(STORAGE_KEY);

const getEffectiveTheme = (preference) => {
  if (preference) return preference;
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
};

export function useTheme() {
  const [preference, setPreference] = useState(getStoredTheme);

  useEffect(() => {
    const theme = preference;
    if (theme) {
      document.documentElement.setAttribute('data-theme', theme);
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
  }, [preference]);

  useEffect(() => {
    if (preference) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => setPreference(null);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [preference]);

  const toggle = useCallback(() => {
    setPreference((prev) => {
      const current = getEffectiveTheme(prev);
      const next = current === 'dark' ? 'light' : 'dark';
      localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }, []);

  const effectiveTheme = getEffectiveTheme(preference);

  return { theme: effectiveTheme, toggle };
}
