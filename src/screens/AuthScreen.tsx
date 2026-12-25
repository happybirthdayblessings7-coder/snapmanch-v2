import { useState, useRef, type FormEvent } from 'react';
import {
  Loader2,
  AlertCircle,
  Camera,
  Eye,
  EyeOff,
  CalendarClock,
  Users,
  MapPin,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import Logo from '@/components/Logo';
import { supabase } from '@/lib/supabase';

const FEATURES = [
  {
    icon: CalendarClock,
    title: 'Time Capsule',
    desc: 'Aaj ki photo band karo, khulegi usi din jo tum chuno. Janamdin, shaadi, ya saalon baad.',
    accent: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    icon: Users,
    title: 'Family aur Sanstha',
    desc: 'Apne parivaar aur sanstha ka apna group, sirf apno ke liye.',
    accent: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  {
    icon: MapPin,
    title: 'Local Help',
    desc: 'Apne sheher mein madad chahiye? Yahan maango, yahin ke log jawab denge.',
    accent: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy tumhare haath mein',
    desc: 'Har post tum tay karo: sabko dikhe, community ko, ya sirf family ko.',
    accent: 'bg-orange-50 text-orange-700 border-orange-200',
  },
];

export default function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const formCardRef = useRef<HTMLDivElement>(null);

  const focusAuthForm = (targetMode: 'login' | 'signup' | 'forgot') => {
    setMode(targetMode);
    setError(null);
    setNotice(null);
    formCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const switchMode = () => {
    focusAuthForm(mode === 'login' ? 'signup' : 'login');
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);

    try {
      if (mode === 'forgot') {
        const cleanEmail = email.trim();
        if (!cleanEmail) throw new Error('Please enter your email address.');
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/`,
        });
        if (resetError) throw resetError;
        setNotice('Password reset link sent. Please check your email inbox.');
        return;
      }

      if (mode === 'signup') {
        const cleanUsername = username.trim().toLowerCase();
        if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
          throw new Error('Username must be 3-20 characters: letters, numbers or underscores.');
        }
        const { data: dup, error: dupError } = await supabase
          .from('profiles')
          .select('id')
          .filter('username', 'ilike', cleanUsername)
          .maybeSingle();
        if (dupError) throw dupError;
        if (dup) throw new Error('That username is already taken. Try another.');

        const { error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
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

        // Fallback: the database trigger normally creates the profile row, but
        // if it missed (e.g. username collision), create it here so the new
        // user is never left without a profile.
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
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
            ? err
            : JSON.stringify(err, null, 2) || 'Unknown error';
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col overflow-x-hidden">
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 lg:py-14 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start lg:items-center">
          {/* LEFT / LANDING CONTENT */}
          <section className="lg:col-span-7 flex flex-col order-1">
            {/* Brand Header */}
            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-white shadow-md shadow-teal-900/10 border border-slate-100 flex items-center justify-center shrink-0">
                <Logo size={32} />
              </div>
              <span className="text-2xl font-bold tracking-tight text-teal-900 notranslate">
                SnapManch
              </span>
            </div>

            {/* Hero Copy */}
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-teal-950 leading-tight">
              Apne log, apna manch.
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              SnapManch par apni family, community aur sheher ke logon se judo — photo share karo,
              madad maango, aur yaadein Time Capsule mein band karke rakho.
            </p>

            {/* Primary CTA (Mobile First Fold + Desktop Anchor) */}
            <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-3 lg:hidden">
              <button
                type="button"
                onClick={() => focusAuthForm('signup')}
                className="w-full sm:w-auto rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-md shadow-teal-700/25 hover:bg-teal-800 active:scale-[0.98] transition"
              >
                Join SnapManch
              </button>
              <button
                type="button"
                onClick={() => focusAuthForm('login')}
                className="w-full sm:w-auto rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-teal-900 hover:bg-slate-50 transition"
              >
                Pehle se account hai? Log in karo
              </button>
            </div>

            {/* 4 Feature Cards (shown below fold on mobile, right in left-column on desktop) */}
            <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {FEATURES.map(({ icon: Icon, title, desc, accent }) => (
                <div
                  key={title}
                  className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-sm hover:shadow-md transition min-w-0"
                >
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center mb-3 ${accent}`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <h2 className="text-sm font-bold text-teal-950">{title}</h2>
                  <p className="mt-1 text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                    {desc}
                  </p>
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

          {/* RIGHT / AUTH FORM CARD */}
          <section
            ref={formCardRef}
            className="lg:col-span-5 w-full max-w-md mx-auto lg:mx-0 lg:ml-auto order-2 scroll-mt-4"
          >
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-xl shadow-teal-900/5 p-5 sm:p-7">
              <div className="mb-5">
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
                        placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        required
                        minLength={6}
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
                        Minimum 6 characters required.
                      </p>
                    )}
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
                  disabled={busy}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-md shadow-teal-700/25 transition active:scale-[0.98] hover:bg-teal-800 disabled:opacity-60"
                >
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                  {mode === 'login'
                    ? 'Log in'
                    : mode === 'signup'
                      ? 'Join SnapManch'
                      : 'Send reset link'}
                </button>

                {mode === 'signup' && (
                  <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                    Sign up karke aap hamari{' '}
                    <a href="/terms" className="font-semibold text-teal-700 hover:underline">
                      Terms
                    </a>{' '}
                    aur{' '}
                    <a href="/privacy" className="font-semibold text-teal-700 hover:underline">
                      Privacy Policy
                    </a>{' '}
                    se sahmat hote hain.
                  </p>
                )}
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
