import { Heart, MessageCircle, UserPlus, Home, LifeBuoy, Users, X, Loader2 } from 'lucide-react';
import { useNotifications, type NotificationKind } from '@/lib/notifications';
import { useI18n, type TranslationKey } from '@/lib/i18n';
import Avatar from '@/components/Avatar';

interface NotificationsPanelProps {
  currentUserId: string;
  onClose: () => void;
  onOpenProfile: (userId: string) => void;
  onOpenHome: () => void;
}

const KIND_TEXT: Record<string, TranslationKey> = {
  like: 'likedYourPost',
  comment: 'commentedOnPost',
  follow: 'followedYou',
  family: 'addedToFamily',
  help: 'respondedToHelp',
};

const KIND_ICON: Record<string, typeof Heart> = {
  like: Heart,
  comment: MessageCircle,
  follow: UserPlus,
  family: Home,
  help: LifeBuoy,
  community: Users,
};

function formatTime(iso?: string): string {
  if (!iso) return '';
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function NotificationsPanel({
  currentUserId,
  onClose,
  onOpenProfile,
  onOpenHome,
}: NotificationsPanelProps) {
  const { t } = useI18n();
  const { notifications, loading, markAllRead, unreadCount } = useNotifications(currentUserId);

  return (
    <div className="fixed inset-0 z-50 flex justify-center">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div className="relative mt-auto mb-0 w-full max-w-lg bg-white rounded-t-3xl max-h-[80vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-teal-900">{t('notifications')}</h2>
            {unreadCount > 0 && (
              <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="text-xs font-semibold text-teal-700 hover:text-teal-900 transition px-2.5 py-1 rounded-full bg-teal-50"
              >
                {t('markAllRead')}
              </button>
            )}
            <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-full hover:bg-slate-100 transition">
              <X className="w-5 h-5 text-slate-500" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto flex-1">
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-6 h-6 text-teal-600 animate-spin" />
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-14 px-6">
              <Heart className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.2} />
              <p className="text-sm text-slate-500">{t('noNotifications')}</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-50">
              {notifications.map((n) => {
                if (!n.actor) return null;
                const Icon = KIND_ICON[n.kind as NotificationKind] ?? Heart;
                const labelKey = KIND_TEXT[n.kind];
                const timeText = formatTime((n as { created_at?: string }).created_at);

                return (
                  <li key={n.id} className={n.read ? '' : 'bg-teal-50/40'}>
                    <button
                      onClick={() => {
                        onClose();
                        if (n.post_id) onOpenHome();
                        else onOpenProfile(n.actor!.id);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 transition"
                    >
                      <div className="relative shrink-0">
                        <Avatar
                          name={n.actor.username}
                          color={n.actor.avatar_color}
                          size="md"
                        />
                        <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-teal-700 flex items-center justify-center border-2 border-white">
                          <Icon className="w-2.5 h-2.5 text-white" />
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-slate-700 leading-snug">
                          <span className="font-semibold text-teal-900">
                            {n.actor.display_name || n.actor.username}
                          </span>{' '}
                          {labelKey ? t(labelKey) : n.body || 'interacted with you'}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          {n.body && labelKey && (
                            <span className="text-xs text-slate-500 truncate">{n.body}</span>
                          )}
                          {timeText && (
                            <span className="text-[11px] text-slate-400 shrink-0">{timeText}</span>
                          )}
                        </div>
                      </div>
                      {!n.read && <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
