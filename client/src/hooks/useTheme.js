import { useEffect, useState, useCallback } from 'react';

const THEME_KEY = 'autotrack:theme'; // values: 'light' | 'dark' | 'system'

function readStoredPreference() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === 'light' || v === 'dark' || v === 'system') return v;
    return 'system';
  } catch {
    return 'system';
  }
}

function resolveFromSystem() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function useTheme() {
  // stored preference: 'light' | 'dark' | 'system'
  const [preference, setPreference] = useState(() => readStoredPreference());

  // effective theme: 'light' | 'dark'
  const [theme, setThemeState] = useState(() => {
    return preference === 'light' || preference === 'dark' ? preference : resolveFromSystem();
  });

  // Apply theme class to root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  // Persist preference (only the preference key, not the resolved theme)
  useEffect(() => {
    try { localStorage.setItem(THEME_KEY, preference); } catch { /* ignore */ }
  }, [preference]);

  useEffect(() => {
    if (preference !== 'system') return undefined;
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;

    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const handle = (e) => setThemeState(e.matches ? 'dark' : 'light');

    // initialize
    setThemeState(mql.matches ? 'dark' : 'light');

    if (mql.addEventListener) mql.addEventListener('change', handle);
    else if (mql.addListener) mql.addListener(handle);

    return () => {
      if (mql.removeEventListener) mql.removeEventListener('change', handle);
      else if (mql.removeListener) mql.removeListener(handle);
    };
  }, [preference]);

  const setTheme = useCallback((next) => {
    if (next === 'system') {
      setPreference('system');
      setThemeState(resolveFromSystem());
      return;
    }
    if (next === 'dark' || next === 'light') {
      setPreference(next);
      setThemeState(next);
    }
  }, []);

  const toggle = useCallback(() => {
    // toggling always sets an explicit user preference (overrides system)
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  return { theme, setTheme, toggle, preference };
}

export default useTheme;
