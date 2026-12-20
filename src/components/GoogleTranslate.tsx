import { useEffect, useRef, useState } from 'react';
import { Languages } from 'lucide-react';

declare global {
  interface Window {
    google?: {
      translate?: {
        TranslateElement: new (options: { pageLanguage: string; autoDisplay: boolean; layout?: unknown }, element: HTMLElement) => void;
      };
    };
    googleTranslateElementInit?: () => void;
  }
}

const COOKIE_READ = () => {
  try {
    return document.cookie.includes('googtrans');
  } catch {
    return false;
  }
};

export default function GoogleTranslate() {
  const holder = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(!!window.google?.translate);

  useEffect(() => {
    if (window.google?.translate) return;
    window.googleTranslateElementInit = () => {
      try {
        if (holder.current && window.google?.translate) {
          new window.google.translate.TranslateElement(
            { pageLanguage: 'en', autoDisplay: false },
            holder.current,
          );
          setReady(true);
        }
      } catch {
        // widget failed to init; dropdown simply won't render
      }
    };
    const existing = document.getElementById('google-translate-script');
    if (!existing) {
      const s = document.createElement('script');
      s.id = 'google-translate-script';
      s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      s.async = true;
      document.head.appendChild(s);
    }
  }, []);

  // Re-apply saved translation on return visits (Google stores its own cookie).
  useEffect(() => {
    if (ready && COOKIE_READ()) {
      const combo = holder.current?.querySelector('.goog-te-combo') as HTMLSelectElement | null;
      combo?.addEventListener('change', () => {});
    }
  }, [ready]);

  return (
    <div className="relative flex items-center" id="google-translate-holder" title="Translate">
      <Languages className="absolute left-2 w-3.5 h-3.5 text-teal-700 pointer-events-none" />
      <div ref={holder} className="pl-6" />
      {!ready && (
        <span className="pl-6 pr-2 text-[11px] font-bold text-teal-800">🌐</span>
      )}
    </div>
  );
}
