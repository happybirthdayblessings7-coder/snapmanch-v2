import { useState, useEffect, useCallback } from 'react';
import { Home, Plus, User, Camera, Heart, LifeBuoy, Mic, Bell } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { I18nProvider, useI18n } from '@/lib/i18n';
import { BuzurgProvider, useBuzurg } from '@/context/BuzurgContext';
import { useNotifications, type AppNotification } from '@/lib/notifications';
import { NotificationsDrawer } from '@/components/NotificationsDrawer';
import GoogleTranslate from '@/components/GoogleTranslate';
import AuthScreen from '@/screens/AuthScreen';
import HomeFeed from '@/screens/HomeFeed';
import CreatePostScreen from '@/screens/CreatePostScreen';
import ProfileScreen from '@/screens/ProfileScreen';
import LocalHelpScreen from '@/screens/LocalHelpScreen';
import Logo from '@/components/Logo';
import type { Sanstha } from '@/lib/types';

type Tab = 'home' | 'help' | 'profile';

function Shell() {
  const { session, loading } = useAuth();
  const { t } = useI18n();
  const { buzurg, setBuzurg } = useBuzurg();
  const [tab, setTab] = useState<Tab>('home');
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);
  const [sansthas, setSansthas] = useState<Sanstha[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const currentUserId = session?.user?.id ?? null;
  const { notifications, loading: loadingNotifs, unreadCount, markAllRead } =
    useNotifications(currentUserId);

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

  function handleSelectNotification(item: AppNotification) {
    setShowNotifications(false);
    if (item.kind === 'follow' && item.actor?.id) {
      setViewingUserId(item.actor.id);
      setTab('profile');
      return;
    }
    if (item.post_id) {
      setTab('home');
    }
  }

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
        <div className={`flex items-center justify-between px-4 py-3 gap-2 ${buzurg ? 'py-4' : ''}`}>
          <Logo size={28} withWordmark />
          <div className="flex items-center gap-3">
            <GoogleTranslate />
            <button
              onClick={() => setBuzurg(!buzurg)}
              aria-pressed={buzurg}
              title={t('buzurgMode')}
              className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition border ${
                buzurg
                  ? 'bg-amber-500 border-amber-500 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
              }`}
            >
              👁 {t('buzurgMode')}
            </button>
            <button
              onClick={() => setShowNotifications(true)}
              aria-label={t('notifications')}
              className="relative p-1 rounded-full hover:bg-slate-100 transition"
            >
              <Bell className="w-6 h-6 text-teal-900" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
            <Camera className="w-6 h-6 text-teal-900" aria-hidden />
          </div>
        </div>
      </header>

      {buzurg && (
        <div className="sticky top-[57px] z-30 bg-amber-50 border-b border-amber-200 px-4 py-3">
          <button
            onClick={() => setShowCreate(true)}
            className="w-full flex items-center justify-center gap-3 rounded-2xl bg-amber-500 py-5 text-lg font-bold text-white shadow-lg shadow-amber-500/30 transition active:scale-[0.98] hover:bg-amber-600"
          >
            <Mic className="w-7 h-7" />
            {t('voicePost')}
          </button>
        </div>
      )}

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

      <NotificationsDrawer
        open={showNotifications}
        onClose={() => setShowNotifications(false)}
        notifications={notifications}
        loading={loadingNotifs}
        unreadCount={unreadCount}
        onMarkAllRead={markAllRead}
        onSelectNotification={handleSelectNotification}
      />
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <BuzurgProvider>
        <AuthProvider>
          <Shell />
        </AuthProvider>
      </BuzurgProvider>
    </I18nProvider>
  );
}
