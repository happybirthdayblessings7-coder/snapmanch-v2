import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const THEME_KEY = 'snapmanch-theme';

type Theme = 'light' | 'dark';

function getInitialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // storage unavailable
  }
  return 'light';
}

interface ThemeContextValue {
  dark: boolean;
  setDark: (v: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue>({ dark: false, setDark: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [dark, setDarkState] = useState<Theme>(getInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    const isDark = dark === 'dark';
    root.classList.toggle('dark', isDark);
    root.setAttribute('data-theme', dark);
    root.style.colorScheme = isDark ? 'dark' : 'light';
  }, [dark]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY && (e.newValue === 'dark' || e.newValue === 'light')) {
        setDarkState(e.newValue);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setDark = (v: boolean) => {
    const next: Theme = v ? 'dark' : 'light';
    setDarkState(next);
    const root = document.documentElement;
    root.classList.toggle('dark', v);
    root.setAttribute('data-theme', next);
    root.style.colorScheme = v ? 'dark' : 'light';
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // storage unavailable
    }
  };

  return <ThemeContext.Provider value={{ dark: dark === 'dark', setDark }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}
