import { useState, useEffect, useRef, type FormEvent } from 'react';
import {
  Loader2,
  AlertCircle,
  Camera,
  Eye,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';
import Logo from '@/components/Logo';
import { supabase } from '@/lib/supabase';

type AuthMode = 'login' | 'signup' | 'forgot';

interface AuthScreenProps {
  initialMode?: AuthMode;
  mode?: AuthMode;
}

const FEATURES = [
  {
    image: '/time-capsule.png',
    alt: 'Time Capsule',
    title: 'Time Capsule',
    desc: 'Aaj ki photo band karo, khulegi usi din jo tum chuno. Janamdin, shaadi, ya saalon baad.',
  },
  {
    image: '/family-community.png',
    alt: 'Family & Community',
    title: 'Family & Community',
    desc: 'Apne parivaar aur community ka apna group, sirf apno ke liye.',
  },
  {
    image: '/local-help.png',
    alt: 'Local Help',
    title: 'Local Help',
    desc: 'Apne sheher mein madad chahiye? Yahan maango, yahin ke log jawab denge.',
  },
  {
    image: '/privacy.png',
    alt: 'Privacy in Your Hands',
    title: 'Privacy in Your Hands',
    desc: 'Har post tum tay karo: sabko dikhe, community ko, ya sirf family ko.',
  },
];

export default function AuthScreen({ initialMode, mode: modeProp }: AuthScreenProps) {
  const resolvedInitialMode: AuthMode = initialMode ?? modeProp ?? 'login';
  const [mode, setMode] = useState<AuthMode>(resolvedInitialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [confirmedAge, setConfirmedAge] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const formCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const nextMode = initialMode ?? modeProp;
    if (nextMode) {
      setMode(nextMode);
      setError(null);
      setNotice(null);
    }
  }, [initialMode, modeProp]);

  const focusAuthForm = (targetMode: AuthMode) => {
    setMode(targetMode);
    setError(null);
    setNotice(null);
    if (typeof window !== 'undefined') {
      const nextPath =
        targetMode === 'signup' ? '/signup' : targetMode === 'login' ? '/login' : '/';
      if (window.location.pathname !== nextPath && targetMode !== 'forgot') {
        window.history.replaceState({}, '', nextPath);
      }
    }
    formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const switchMode = () => {
    focusAuthForm(mode === 'login' ? 'signup' : 'login');
  };

  async function handleGoogleLogin() {
    setError(null);
    setNotice(null);
    setGoogleBusy(true);
    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/`,
        },
      });
      if (oauthError) throw oauthError;
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google login abhi connect nahi ho paaya. Dobara koshish karein.';
      setError(msg);
      setGoogleBusy(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    try {
      const cleanEmail = email.trim();
      if (!cleanEmail) {
        throw new Error('Kripya apna email address daalein.');
      }

      if (mode === 'forgot') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/`,
        });
        if (resetError) throw resetError;
        setNotice('Password reset link bhej diya hai. Kripya apna email inbox check karein.');
        return;
      }

      if (mode === 'signup') {
        const cleanUsername = username.trim().toLowerCase();
        if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
          throw new Error(
            'Username 3-20 characters ka hona chahiye (sirf letters, numbers ya underscore _).'
          );
        }
        if (!displayName.trim()) {
          throw new Error('Kripya apna poora naam daalein.');
        }
        if (password.length < 8) {
          throw new Error('Password kam se kam 8 characters ka hona chahiye.');
        }
        if (!acceptedTerms) {
          throw new Error('Sign up karne ke liye Terms & Privacy Policy ko tick karein.');
        }
        if (!confirmedAge) {
          throw new Error('Kripya confirm karein ki aapki umar 13 saal ya usse zyada hai.');
        }

        const { data: dup, error: dupError } = await supabase
          .from('profiles')
          .select('id')
          .filter('username', 'ilike', cleanUsername)
          .maybeSingle();
        if (dupError) throw dupError;
        if (dup) throw new Error('Yeh username pehle se liya ja chuka hai. Koi doosra try karein.');

        const { error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: {
              username: cleanUsername,
              display_name: displayName.trim() || cleanUsername,
              city: city.trim() || null,
            },
          },
        });
        if (signUpError) throw signUpError;

        const { data: sessionData } = await supabase.auth.getSession();
        const newUser = sessionData.session?.user;
        if (newUser) {
          const { data: existing } = await supabase
            .from('profiles')
            .select('id')
            .eq('id', newUser.id)
            .maybeSingle();
          if (!existing) {
            const { error: insertError } = await supabase.from('profiles').insert({
              id: newUser.id,
              username: cleanUsername,
              display_name: displayName.trim() || cleanUsername,
              city: city.trim() || null,
            });
            if (insertError) console.error('Profile fallback insert failed:', insertError.message);
          }
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInError) {
          if (signInError.message.toLowerCase().includes('invalid login credentials')) {
            throw new Error('Email ya password galat hai. Dobara check karein.');
          }
          throw signInError;
        }
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
            ? err
            : JSON.stringify(err, null, 2) || 'Kuch galat ho gaya. Dobara koshish karein.';
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col overflow-x-hidden">
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-10 lg:py-14 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start lg:items-center">
          {/* AUTH FORM CARD (Top on Mobile, Right on Desktop) */}
          <section
            ref={formCardRef}
            className="lg:col-span-5 w-full max-w-md mx-auto lg:mx-0 lg:ml-auto order-1 lg:order-2 scroll-mt-4"
          >
            {/* Brand Header on Mobile Top */}
            <div className="flex lg:hidden items-center justify-center gap-2.5 mb-4">
              <div className="w-10 h-10 rounded-xl bg-white shadow-sm border border-slate-100 flex items-center justify-center shrink-0">
                <Logo size={26} />
              </div>
              <span className="text-xl font-bold tracking-tight text-teal-900 notranslate">
                SnapManch
              </span>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl shadow-teal-900/5 p-5 sm:p-7">
              <div className="mb-4">
                <h2 className="text-xl font-bold text-teal-950">
                  {mode === 'login'
                    ? 'Log in to SnapManch'
                    : mode === 'signup'
                      ? 'Create your free account'
                      : 'Reset your password'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {mode === 'login'
                    ? 'Apne account mein wapas aao aur apno se judo.'
                    : mode === 'signup'
                      ? 'Free hai, hamesha ke liye.'
                      : 'Apna registered email daalo, reset link bhej denge.'}
                </p>
              </div>

              {mode !== 'forgot' && (
                <>
                  <button
                    type="button"
                    onClick={() => void handleGoogleLogin()}
                    disabled={googleBusy || busy}
                    className="w-full flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 active:scale-[0.98] transition disabled:opacity-60"
                  >
                    {googleBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin text-teal-700" />
                    ) : (
                      <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                        />
                        <path
                          fill="#34A853"
                          d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                        />
                      </svg>
                    )}
                    Continue with Google
                  </button>

                  <div className="relative my-4">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-slate-200" />
                    </div>
                    <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                      <span className="bg-white px-2 text-slate-400 font-semibold">ya email se</span>
                    </div>
                  </div>
                </>
              )}

              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
                {mode === 'signup' && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-username"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Username <span className="text-amber-600">*</span>
                      </label>
                      <input
                        id="auth-username"
                        type="text"
                        placeholder="e.g. sachin_kumar"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        autoComplete="username"
                        required
                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 transition"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="auth-displayname"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Full name <span className="text-amber-600">*</span>
                      </label>
                      <input
                        id="auth-displayname"
                        type="text"
                        placeholder="Your full name"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        required
                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 transition"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="auth-city"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        City <span className="text-slate-400 font-normal">(optional)</span>
                      </label>
                      <input
                        id="auth-city"
                        type="text"
                        placeholder="e.g. Sirsa, Bathinda"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        maxLength={60}
                        autoComplete="address-level2"
                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 transition"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Email <span className="text-amber-600">*</span>
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 transition"
                  />
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Password <span className="text-amber-600">*</span>
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => focusAuthForm('forgot')}
                          className="text-[11px] font-semibold text-teal-700 hover:underline"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder={mode === 'signup' ? 'At least 8 characters' : 'Enter password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        required
                        minLength={mode === 'signup' ? 8 : undefined}
                        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 pr-12 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100 transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 rounded-lg text-slate-500 hover:text-teal-700 hover:bg-teal-50 transition"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {mode === 'signup' && (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Minimum 8 characters required.
                      </p>
                    )}
                  </div>
                )}

                {mode === 'signup' && (
                  <div className="space-y-2 pt-1">
                    <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e) => setAcceptedTerms(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-500"
                      />
                      <span>
                        Main SnapManch ki{' '}
                        <a href="/terms" className="font-semibold text-teal-700 hover:underline">
                          Terms
                        </a>{' '}
                        aur{' '}
                        <a href="/privacy" className="font-semibold text-teal-700 hover:underline">
                          Privacy Policy
                        </a>{' '}
                        se sahmat hoon.
                      </span>
                    </label>
                    <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={confirmedAge}
                        onChange={(e) => setConfirmedAge(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-500"
                      />
                      <span>Main confirm karta/karti hoon ki meri umar 13 saal ya usse zyada hai.</span>
                    </label>
                  </div>
                )}

                {error && (
                  <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>{error}</span>
                  </div>
                )}

                {notice && (
                  <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-900">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                    <span>{notice}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || googleBusy}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-md shadow-teal-700/25 transition active:scale-[0.98] hover:bg-teal-800 disabled:opacity-60"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {mode === 'login'
                    ? 'Log in'
                    : mode === 'signup'
                      ? 'Join SnapManch'
                      : 'Send reset link'}
                </button>
              </form>

              <div className="mt-5 pt-4 border-t border-slate-100 text-center text-sm text-slate-600">
                {mode === 'login' ? (
                  <p>
                    Don&apos;t have an account?{' '}
                    <button
                      type="button"
                      onClick={switchMode}
                      className="font-semibold text-teal-700 hover:text-teal-800 py-1 px-1"
                    >
                      Join SnapManch
                    </button>
                  </p>
                ) : (
                  <p>
                    Pehle se account hai?{' '}
                    <button
                      type="button"
                      onClick={() => focusAuthForm('login')}
                      className="font-semibold text-teal-700 hover:text-teal-800 py-1 px-1"
                    >
                      Log in karo
                    </button>
                  </p>
                )}
              </div>
            </div>

            <p className="mt-4 text-center text-xs text-slate-500 flex items-center justify-center gap-1.5 lg:hidden">
              <Camera className="w-3.5 h-3.5 text-teal-600" />
              Free hai, hamesha ke liye
            </p>
          </section>

          {/* LANDING / FEATURES CONTENT (Below Form on Mobile, Left on Desktop) */}
          <section className="lg:col-span-7 flex flex-col order-2 lg:order-1">
            {/* Desktop Brand Header */}
            <div className="hidden lg:flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-white shadow-md shadow-teal-900/10 border border-slate-100 flex items-center justify-center shrink-0">
                <Logo size={32} />
              </div>
              <span className="text-2xl font-bold tracking-tight text-teal-900 notranslate">
                SnapManch
              </span>
            </div>

            {/* Hero Copy */}
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-teal-950 leading-tight text-center lg:text-left">
              Apne log, apna manch.
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl text-center lg:text-left mx-auto lg:mx-0">
              SnapManch par apni family, community aur sheher ke logon se judo — photo share karo,
              madad maango, aur yaadein Time Capsule mein band karke rakho.
            </p>

            {/* 4 Feature Cards with Uploaded Images */}
            <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {FEATURES.map(({ image, alt, title, desc }) => (
                <div
                  key={title}
                  className="rounded-2xl bg-white border border-slate-200/80 overflow-hidden shadow-sm hover:shadow-md transition min-w-0 flex flex-col"
                >
                  <div className="w-full h-36 bg-slate-100 overflow-hidden">
                    <img
                      src={image}
                      alt={alt}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-4 flex-1">
                    <h2 className="text-sm font-bold text-teal-950">{title}</h2>
                    <p className="mt-1 text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                      {desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Bottom CTA */}
            <div className="hidden lg:flex items-center gap-4 mt-6">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-full px-3 py-1.5">
                <Camera className="w-3.5 h-3.5 text-teal-700" />
                Free hai, hamesha ke liye
              </span>
              <button
                type="button"
                onClick={() => focusAuthForm('signup')}
                className="rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-amber-700 transition"
              >
                Join SnapManch
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-slate-200 bg-white/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p className="flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5 text-teal-600" />
            <span>SnapManch — Free hai, hamesha ke liye</span>
          </p>
          <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <a href="/privacy" className="hover:text-teal-800 font-medium transition">
              Privacy Policy
            </a>
            <a href="/terms" className="hover:text-teal-800 font-medium transition">
              Terms
            </a>
            <a href="/about" className="hover:text-teal-800 font-medium transition">
              About
            </a>
            <a href="/contact" className="hover:text-teal-800 font-medium transition">
              Contact
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
