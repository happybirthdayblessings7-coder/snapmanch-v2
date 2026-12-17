import { useState, type FormEvent } from 'react';
import { Loader2, AlertCircle, Camera, Eye, EyeOff } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export default function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const switchMode = () => {
    setMode(mode === 'login' ? 'signup' : 'login');
    setError(null);
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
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
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center px-6 py-12">
      <div className="w-full max-w-sm mx-auto">
        <div className="flex flex-col items-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-teal-700 to-amber-600 flex items-center justify-center shadow-lg shadow-teal-800/25 mb-4">
            <Camera className="w-8 h-8 text-white" strokeWidth={1.8} />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-teal-900">SnapManch</h1>
          <p className="text-sm text-slate-500 mt-1.5">Your moments. Your manch. Your communities.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'signup' && (
            <>
              <input
                type="text"
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
              />
              <input
                type="text"
                placeholder="Full name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
              />
              <input
                type="text"
                placeholder="City (optional)"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                maxLength={60}
                autoComplete="address-level2"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
              />
            </>
          )}
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
          />
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={6}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 pr-12 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition"
            >
              {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-md shadow-teal-700/25 transition active:scale-[0.98] hover:bg-teal-800 disabled:opacity-60"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-slate-600">
          {mode === 'login' ? (
            <p>
              Don&apos;t have an account?{' '}
              <button onClick={switchMode} className="font-semibold text-teal-700 hover:text-teal-800">
                Sign up
              </button>
            </p>
          ) : (
            <p>
              Already have an account?{' '}
              <button onClick={switchMode} className="font-semibold text-teal-700 hover:text-teal-800">
                Log in
              </button>
            </p>
          )}
        </div>
      </div>

      <p className="mt-10 text-center text-[11px] text-slate-400 flex items-center justify-center gap-1">
        <Camera className="w-3 h-3 text-teal-600" />
        SnapManch — free forever for communities
      </p>
    </div>
  );
}
