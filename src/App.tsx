import { useState, useEffect, useCallback } from 'react';
import { Home, Plus, User, Camera, Heart, LifeBuoy, ChevronDown } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { I18nProvider, useI18n, LANGUAGES } from '@/lib/i18n';
import AuthScreen from '@/screens/AuthScreen';
import HomeFeed from '@/screens/HomeFeed';
import CreatePostScreen from '@/screens/CreatePostScreen';
import ProfileScreen from '@/screens/ProfileScreen';
import LocalHelpScreen from '@/screens/LocalHelpScreen';
import NotificationsPanel from '@/components/NotificationsPanel';
import Logo from '@/components/Logo';
import type { Sanstha } from '@/lib/types';

type Tab = 'home' | 'help' | 'profile';

function Shell() {
  const { session, profile: myProfile, loading } = useAuth();
  const { t, lang, setLang } = useI18n();  const [tab, setTab] = useState<Tab>('home');
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const [sansthas, setSansthas] = useState<Sanstha[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const loadSansthas = useCallback(async () => {
    const { data } = await supabase.from('sansthas').select('*').order('created_at', { ascending: true });
    if (data) setSansthas(data);
  }, []);

  useEffect(() => {
    if (session) loadSansthas();
  }, [session, loadSansthas]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <Heart className="w-10 h-10 text-teal-700 fill-teal-700 animate-pulse" />
      </div>
    );
  }

  if (!session) return <AuthScreen />;

  return (
    <div className="min-h-screen bg-[#F8FAFC] max-w-lg mx-auto relative">
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="flex items-center justify-between px-4 py-3">
          <Logo size={28} withWordmark />
          <div className="flex items-center gap-3">
            <div className="relative">
              <select
                value={lang}
                onChange={(e) => setLang(e.target.value as typeof lang)}
                aria-label="Language"
                className="appearance-none rounded-full border border-teal-200 bg-teal-50 pl-3 pr-7 py-1 text-[11px] font-bold text-teal-800 transition hover:bg-teal-100 active:scale-95 outline-none focus:ring-2 focus:ring-teal-200 cursor-pointer"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-teal-700 pointer-events-none" />
            </div>
            <button onClick={() => setShowNotifications(true)} aria-label={t('notifications')} className="relative">
              <Heart className="w-6 h-6 text-teal-900" />
            </button>
            <Camera className="w-6 h-6 text-teal-900" aria-hidden />
          </div>
        </div>
      </header>

      {showCreate ? (
        <CreatePostScreen
          sansthas={sansthas}
          onClose={() => setShowCreate(false)}
          onPosted={() => {
            setShowCreate(false);
            setReloadKey((k) => k + 1);
            setTab('home');
            showToast('Your post is live!');
          }}
        />
      ) : (
        <>
          {tab === 'home' ? (
            <HomeFeed
              sansthas={sansthas}
              reloadKey={reloadKey}
              onSansthaCreated={loadSansthas}
              onCreateClick={() => setShowCreate(true)}
              onOpenProfile={(userId) => {
                setViewingUserId(userId);
                setTab('profile');
              }}
              onToast={showToast}
            />
          ) : tab === 'help' ? (
            <LocalHelpScreen currentUserId={session.user.id} onToast={showToast} />
          ) : (
            <ProfileScreen viewingUserId={viewingUserId} onToast={showToast} />
          )}

          <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200">
            <div className="max-w-lg mx-auto flex items-center justify-around py-2.5">
              <button onClick={() => setTab('home')} aria-label="Home" className="p-2 active:scale-90 transition">
                <Home className={`w-6 h-6 ${tab === 'home' ? 'text-amber-600' : 'text-teal-900'}`} />
              </button>
              <button
                onClick={() => setTab('help')}
                aria-label="Local Help"
                className="p-2 active:scale-90 transition"
              >
                <LifeBuoy className={`w-6 h-6 ${tab === 'help' ? 'text-amber-600' : 'text-teal-900'}`} />
              </button>
              <button
                onClick={() => setShowCreate(true)}
                aria-label="Create post"
                className="w-11 h-11 -mt-4 rounded-xl bg-teal-700 shadow-lg shadow-teal-700/30 flex items-center justify-center active:scale-95 transition hover:bg-teal-800"
              >
                <Plus className="w-6 h-6 text-white" />
              </button>
              <button
                onClick={() => {
                  setViewingUserId(null);
                  setTab('profile');
                }}
                aria-label="Profile"
                className={`p-2 active:scale-90 transition ${tab === 'profile' ? 'text-amber-600' : 'text-teal-900'}`}
              >
                <User className={`w-6 h-6 ${tab === 'profile' ? 'text-amber-600' : 'text-teal-900'}`} />
              </button>
            </div>
          </nav>
        </>
      )}

      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-teal-900 text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-lg animate-fade-in max-w-[90%] text-center">
          {toast}
        </div>
      )}

      {showNotifications && (
        <NotificationsPanel
          currentUserId={session.user.id}
          onClose={() => setShowNotifications(false)}
          onOpenProfile={(userId) => {
            setShowNotifications(false);
            setViewingUserId(userId);
            setTab('profile');
          }}
          onOpenHome={() => {
            setShowNotifications(false);
            setTab('home');
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <Shell />
      </AuthProvider>
    </I18nProvider>
  );
}
