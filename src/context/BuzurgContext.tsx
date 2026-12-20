import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const BUZURG_KEY = 'snapmanch-buzurg';

function initialBuzurg(): boolean {
  try {
    return localStorage.getItem(BUZURG_KEY) === '1';
  } catch {
    return false;
  }
}

interface BuzurgContextValue {
  buzurg: boolean;
  setBuzurg: (v: boolean) => void;
}

const BuzurgContext = createContext<BuzurgContextValue>({ buzurg: false, setBuzurg: () => {} });

export function BuzurgProvider({ children }: { children: ReactNode }) {
  const [buzurg, setBuzurgState] = useState<boolean>(initialBuzurg);

  useEffect(() => {
    const root = document.documentElement;
    if (buzurg) root.classList.add('buzurg');
    else root.classList.remove('buzurg');
  }, [buzurg]);

  const setBuzurg = (v: boolean) => {
    setBuzurgState(v);
    try {
      localStorage.setItem(BUZURG_KEY, v ? '1' : '0');
    } catch {
      // storage unavailable
    }
  };

  return <BuzurgContext.Provider value={{ buzurg, setBuzurg }}>{children}</BuzurgContext.Provider>;
}

export function useBuzurg() {
  return useContext(BuzurgContext);
}
