import { StrictMode, useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import LegalPage, { LEGAL_ROUTES, type LegalRoute } from './screens/LegalPage.tsx';
import './index.css';

function Router() {
  const [route, setRoute] = useState<LegalRoute | null>(
    (LEGAL_ROUTES as string[]).includes(window.location.pathname) ? (window.location.pathname as LegalRoute) : null,
  );

  useEffect(() => {
    const onPop = () => {
      setRoute((LEGAL_ROUTES as string[]).includes(window.location.pathname) ? (window.location.pathname as LegalRoute) : null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  if (route) return <LegalPage route={route} />;
  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router />
  </StrictMode>
);
