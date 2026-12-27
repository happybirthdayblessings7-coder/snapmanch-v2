import { useEffect, useRef, useState } from 'react';
import { Languages } from 'lucide-react';

declare global {
  interface Window {
    google?: {
      translate?: {
        TranslateElement: new (
          options: {
            pageLanguage: string;
            autoDisplay: boolean;
            layout?: unknown;
          },
          element: HTMLElement,
        ) => void;
      };
    };
    googleTranslateElementInit?: () => void;
  }
}

function hideTranslateBanner() {
  if (typeof document === 'undefined') return;
  document.body.style.top = '0px';
  document.documentElement.style.marginTop = '0px';

  const banners = document.querySelectorAll<HTMLElement>(
    '.goog-te-banner-frame, .goog-te-balloon-frame, iframe.goog-te-banner-frame, .skiptranslate > iframe',
  );
  banners.forEach((el) => {
    el.style.display = 'none';
    el.style.visibility = 'hidden';
  });

  // Relabel "Select Language" -> "Language" so pill stays compact
  const combos = document.querySelectorAll<HTMLSelectElement>(
    '.goog-te-gadget .goog-te-combo, #google-translate-holder .goog-te-combo',
  );
  combos.forEach((combo) => {
    const firstOpt = combo.options?.[0];
    if (firstOpt && /select language/i.test(firstOpt.textContent || '')) {
      firstOpt.textContent = 'Language';
    }
  });
}

export default function GoogleTranslate() {
  const holder = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(!!window.google?.translate);

  useEffect(() => {
    if (window.google?.translate) {
      setReady(true);
    } else {
      window.googleTranslateElementInit = () => {
        try {
          if (holder.current && window.google?.translate) {
            holder.current.innerHTML = '';
            new window.google.translate.TranslateElement(
              { pageLanguage: 'en', autoDisplay: false },
              holder.current,
            );
            setReady(true);
            hideTranslateBanner();
          }
        } catch {
          // widget failed to init; dropdown simply won't render
        }
      };

      const existing = document.getElementById('google-translate-script');
      if (!existing) {
        const s = document.createElement('script');
        s.id = 'google-translate-script';
        s.src =
          'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
        s.async = true;
        document.head.appendChild(s);
      }
    }

    hideTranslateBanner();

    const observer = new MutationObserver(() => {
      hideTranslateBanner();
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class'],
    });

    const interval = window.setInterval(hideTranslateBanner, 1200);

    return () => {
      observer.disconnect();
      window.clearInterval(interval);
    };
  }, []);

  return (
    <div
      className="notranslate relative flex items-center shrink-0"
      id="google-translate-holder"
      title="Language"
      translate="no"
    >
      <Languages className="absolute left-2 w-3.5 h-3.5 text-teal-700 dark:text-teal-300 pointer-events-none z-10" />
      <div ref={holder} className="pl-6" />
      {!ready && (
        <span className="pl-6 pr-2 text-[11px] font-bold text-teal-800 dark:text-teal-200">
          Language
        </span>
      )}
    </div>
  );
}
