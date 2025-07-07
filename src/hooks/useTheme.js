import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'thread-tangles:theme';

const getSystemTheme = () =>
  window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';

export function useTheme() {
  const [preference, setPreference] = useState(() => localStorage.getItem(STORAGE_KEY));
  const [systemTheme, setSystemTheme] = useState(getSystemTheme);

  const effectiveTheme = preference || systemTheme;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', effectiveTheme);
  }, [effectiveTheme]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const handler = (e) => setSystemTheme(e.matches ? 'light' : 'dark');
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const toggle = useCallback(() => {
    setPreference((prev) => {
      const next = (prev || getSystemTheme()) === 'dark' ? 'light' : 'dark';
      localStorage.setItem(STORAGE_KEY, next);
      return next;
    });
  }, []);

  return { theme: effectiveTheme, toggle };
}
