import { useEffect, useRef, useState } from 'react';
import { Languages, ChevronDown, Check, RotateCcw } from 'lucide-react';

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

const POPULAR_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ (Punjabi)' },
  { code: 'ur', label: 'اردو (Urdu)' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'mr', label: 'मराठी (Marathi)' },
  { code: 'ta', label: 'தமிழ் (Tamil)' },
  { code: 'te', label: 'తెలుగు (Telugu)' },
  { code: 'gu', label: 'ગુજરાતી (Gujarati)' },
  { code: 'ar', label: 'العربية (Arabic)' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'ban', label: 'Balinese' },
];

function hideTranslateBanner() {
  if (typeof document === 'undefined') return;
  document.body.style.top = '0px';
  document.documentElement.style.marginTop = '0px';

  document
    .querySelectorAll<HTMLElement>(
      '.goog-te-banner-frame, .goog-te-balloon-frame, iframe.goog-te-banner-frame, .skiptranslate > iframe',
    )
    .forEach((el) => {
      el.style.display = 'none';
      el.style.visibility = 'hidden';
    });
}

function getCurrentLangFromCookie(): string {
  if (typeof document === 'undefined') return 'en';
  const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
  if (!match) return 'en';
  const parts = decodeURIComponent(match[1]).split('/');
  return parts[2] || 'en';
}

function setGoogTransCookie(langCode: string) {
  const host = window.location.hostname;
  const value = langCode === 'en' ? '' : `/en/${langCode}`;
  const expires = langCode === 'en' ? 'expires=Thu, 01 Jan 1970 00:00:00 GMT' : '';

  document.cookie = `googtrans=${value}; path=/; ${expires}`;
  if (host && host !== 'localhost') {
    document.cookie = `googtrans=${value}; domain=${host}; path=/; ${expires}`;
    const parts = host.split('.');
    if (parts.length >= 2) {
      const rootDomain = `.${parts.slice(-2).join('.')}`;
      document.cookie = `googtrans=${value}; domain=${rootDomain}; path=/; ${expires}`;
    }
  }
}

export default function GoogleTranslate() {
  const holderRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState<string>(() => getCurrentLangFromCookie());

  useEffect(() => {
    window.googleTranslateElementInit = () => {
      try {
        if (holderRef.current && window.google?.translate) {
          holderRef.current.innerHTML = '';
          new window.google.translate.TranslateElement(
            { pageLanguage: 'en', autoDisplay: false },
            holderRef.current,
          );
          hideTranslateBanner();
        }
      } catch {
        // ignore widget init errors
      }
    };

    if (!document.getElementById('google-translate-script')) {
      const s = document.createElement('script');
      s.id = 'google-translate-script';
      s.src =
        'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      s.async = true;
      document.head.appendChild(s);
    }

    hideTranslateBanner();
    const observer = new MutationObserver(hideTranslateBanner);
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

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  function applyLanguage(langCode: string) {
    setCurrentLang(langCode);
    setOpen(false);

    const combo = document.querySelector<HTMLSelectElement>(
      '#google-translate-holder select.goog-te-combo, .goog-te-combo',
    );
    if (combo) {
      combo.value = langCode === 'en' ? '' : langCode;
      combo.dispatchEvent(new Event('change', { bubbles: true }));
    }

    setGoogTransCookie(langCode);
    window.location.reload();
  }

  const activeLabel =
    POPULAR_LANGUAGES.find((l) => l.code === currentLang)?.label.split(' ')[0] ||
    currentLang.toUpperCase();

  return (
    <div
      ref={wrapRef}
      id="google-translate-holder"
      className="notranslate relative inline-flex items-center shrink-0"
      translate="no"
    >
      <div
        ref={holderRef}
        aria-hidden="true"
        className="sr-only pointer-events-none"
      />

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Change language"
        className="inline-flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-teal-900 dark:text-teal-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition whitespace-nowrap"
      >
        <Languages className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300 shrink-0" />
        <span>{currentLang === 'en' ? 'Lang' : activeLabel}</span>
        <ChevronDown className="w-3 h-3 opacity-75 shrink-0" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-52 max-h-72 overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111a2c] shadow-xl py-1.5 z-50"
        >
          {POPULAR_LANGUAGES.map((lang) => {
            const selected = currentLang === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                role="menuitem"
                onClick={() => applyLanguage(lang.code)}
                className={`w-full flex items-center justify-between px-3 py-2 text-left text-xs font-medium transition ${
                  selected
                    ? 'bg-teal-50 dark:bg-teal-900/40 text-teal-900 dark:text-teal-100 font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span>{lang.label}</span>
                {selected && <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300" />}
              </button>
            );
          })}

          {currentLang !== 'en' && (
            <button
              type="button"
              role="menuitem"
              onClick={() => applyLanguage('en')}
              className="w-full flex items-center gap-2 px-3 py-2 mt-1 border-t border-slate-100 dark:border-slate-800 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-slate-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset to English
            </button>
          )}
        </div>
      )}
    </div>
  );
}
