import { useState, useEffect, useCallback, useRef } from 'react';
import { Home, Plus, User, Camera, Heart, LifeBuoy, Mic, Bell } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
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
import LegalPage from '@/screens/LegalPage';
import Logo from '@/components/Logo';
import type { Sanstha } from '@/lib/types';

type Tab = 'home' | 'help' | 'profile';
type LegalSection = 'privacy' | 'terms' | 'about' | 'contact' | 'help';
type AuthRoute = 'signup' | 'login' | null;

function getLegalRouteFromPath(): LegalSection | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  if (path === '/privacy' || path === '/privacy-policy') return 'privacy';
  if (path === '/terms' || path === '/terms-of-service') return 'terms';
  if (path === '/about') return 'about';
  if (path === '/contact') return 'contact';
  if (path === '/help') return 'help';
  return null;
}

function getAuthRouteFromPath(): AuthRoute {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  if (path === '/signup' || path === '/register') return 'signup';
  if (path === '/login' || path === '/signin') return 'login';
  return null;
}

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
  const [legalRoute, setLegalRoute] = useState<LegalSection | null>(() => getLegalRouteFromPath());
  const [authRoute, setAuthRoute] = useState<AuthRoute>(() => getAuthRouteFromPath());
  const toastTimerRef = useRef<number | null>(null);

  const currentUserId = session?.user?.id ?? null;
  const { notifications, loading: loadingNotifs, unreadCount, markAllRead } =
    useNotifications(currentUserId);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setLegalRoute(getLegalRouteFromPath());
      setAuthRoute(getAuthRouteFromPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadSansthas = useCallback(async () => {
    const { data } = await supabase
      .from('sansthas')
      .select('*')
      .order('created_at', { ascending: true });
    if (data) setSansthas(data);
  }, []);

  useEffect(() => {
    if (session) void loadSansthas();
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

  function closeLegalPage() {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      window.history.replaceState({}, '', '/');
      setLegalRoute(null);
    }
  }

  if (legalRoute) {
    const LegalComponent = LegalPage as unknown as (props: {
      section?: LegalSection;
      page?: LegalSection;
      tab?: LegalSection;
      onBack?: () => void;
      onClose?: () => void;
    }) => JSX.Element;

    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0b1220] flex flex-col">
        <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#111a2c]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
            <a href="/" className="notranslate flex items-center gap-2 shrink-0" translate="no">
              <Logo size={24} withWordmark />
            </a>
            <button
              type="button"
              onClick={closeLegalPage}
              className="notranslate rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-teal-900 dark:text-teal-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              translate="no"
            >
              Back to SnapManch
            </button>
          </div>
        </header>
        <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-6">
          <LegalComponent
            section={legalRoute}
            page={legalRoute}
            tab={legalRoute}
            onBack={closeLegalPage}
            onClose={closeLegalPage}
          />
        </main>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0b1220] flex items-center justify-center">
        <Heart className="w-10 h-10 text-teal-700 fill-teal-700 animate-pulse" />
      </div>
    );
  }

  if (!session) {
    const currentPath =
      typeof window !== 'undefined'
        ? window.location.pathname.replace(/\/+$/, '').toLowerCase()
        : '/';
    const isKnownAuthOrRoot =
      currentPath === '' ||
      currentPath === '/' ||
      authRoute === 'signup' ||
      authRoute === 'login';

    if (!isKnownAuthOrRoot) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0b1220] flex items-center justify-center px-4">
          <div className="max-w-md w-full bg-white dark:bg-[#111a2c] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 text-center space-y-4 shadow-sm">
            <h1 className="text-xl font-bold text-teal-950 dark:text-teal-100">Page nahi mila</h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Yeh link SnapManch par maujood nahi hai. Homepage par jaayein ya naya account banayein.
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <a
                href="/"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-2 text-sm font-semibold text-teal-900 dark:text-teal-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              >
                Homepage
              </a>
              <a
                href="/signup"
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 transition"
              >
                Join / Sign Up
              </a>
            </div>
          </div>
        </div>
      );
    }

    const AuthComponent = AuthScreen as unknown as (props: {
      initialMode?: 'login' | 'signup';
      mode?: 'login' | 'signup';
    }) => JSX.Element;

    const initialMode = authRoute === 'signup' ? 'signup' : 'login';
    return <AuthComponent initialMode={initialMode} mode={initialMode} />;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0b1220] max-w-lg mx-auto relative overflow-x-hidden">
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-[#111a2c]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div
          className={`flex items-center justify-between px-3 gap-2 min-w-0 w-full snapmanch-header ${
            buzurg ? 'py-3' : 'py-2'
          }`}
        >
          {/* Left: Logo balanced with flex-1 + notranslate */}
          <div className="notranslate flex-1 min-w-0 flex items-center" translate="no">
            <Logo size={22} withWordmark />
          </div>

          {/* Right: Compact, protected action controls */}
          <div className="flex items-center gap-1.5 shrink-0 snapmanch-header-actions">
            <div className="min-w-0 max-w-[104px] overflow-hidden">
              <GoogleTranslate />
            </div>
            <button
              type="button"
              onClick={() => setBuzurg(!buzurg)}
              aria-pressed={buzurg}
              title={t('buzurgMode')}
              translate="no"
              className={`notranslate rounded-full px-2 py-1 text-[10px] font-bold transition border shrink-0 whitespace-nowrap ${
                buzurg
                  ? 'bg-amber-500 border-amber-500 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
              }`}
            >
              👁 {t('buzurgMode')}
            </button>
            <button
              type="button"
              onClick={() => setShowNotifications(true)}
              aria-label={t('notifications')}
              translate="no"
              className="notranslate relative p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
            >
              <Bell className="w-4 h-4 text-teal-900 dark:text-teal-200" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-amber-600 text-white text-[9px] font-bold flex items-center justify-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              aria-label={t('newPost')}
              title={t('newPost')}
              translate="no"
              className="notranslate p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
            >
              <Camera className="w-4 h-4 text-teal-900 dark:text-teal-200" />
            </button>
          </div>
        </div>
      </header>

      {buzurg && (
        <div className="sticky top-[50px] z-30 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 px-4 py-3">
          <button
            type="button"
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
              onSansthaCreated={() => void loadSansthas()}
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

          <nav
            className="notranslate fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-[#111a2c] border-t border-slate-200 dark:border-slate-800"
            translate="no"
          >
            <div className="max-w-lg mx-auto flex items-center justify-around py-1.5">
              <button
                type="button"
                onClick={() => setTab('home')}
                aria-label="Home"
                className="flex flex-col items-center gap-0.5 px-2 py-1 active:scale-90 transition"
              >
                <Home
                  className={`w-5 h-5 ${
                    tab === 'home' ? 'text-amber-600' : 'text-teal-900 dark:text-teal-200'
                  }`}
                />
                <span
                  className={`text-[10px] font-semibold ${
                    tab === 'home' ? 'text-amber-600' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Home
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab('help')}
                aria-label="Local Help"
                className="flex flex-col items-center gap-0.5 px-2 py-1 active:scale-90 transition"
              >
                <LifeBuoy
                  className={`w-5 h-5 ${
                    tab === 'help' ? 'text-amber-600' : 'text-teal-900 dark:text-teal-200'
                  }`}
                />
                <span
                  className={`text-[10px] font-semibold ${
                    tab === 'help' ? 'text-amber-600' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Help
                </span>
              </button>
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                aria-label="Create post"
                className="w-11 h-11 -mt-3 rounded-xl bg-teal-700 shadow-lg shadow-teal-700/30 flex items-center justify-center active:scale-95 transition hover:bg-teal-800"
              >
                <Plus className="w-6 h-6 text-white" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewingUserId(null);
                  setTab('profile');
                }}
                aria-label="Profile"
                className="flex flex-col items-center gap-0.5 px-2 py-1 active:scale-90 transition"
              >
                <User
                  className={`w-5 h-5 ${
                    tab === 'profile' ? 'text-amber-600' : 'text-teal-900 dark:text-teal-200'
                  }`}
                />
                <span
                  className={`text-[10px] font-semibold ${
                    tab === 'profile' ? 'text-amber-600' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Profile
                </span>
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
    <ThemeProvider>
      <I18nProvider>
        <BuzurgProvider>
          <AuthProvider>
            <Shell />
          </AuthProvider>
        </BuzurgProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
