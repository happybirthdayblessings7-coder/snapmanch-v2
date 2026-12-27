import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Heart,
  MessageCircle,
  Reply,
  Repeat2,
  Share2,
  UserPlus,
  Users,
  LifeBuoy,
  CheckCheck,
  X,
  Loader2,
} from 'lucide-react';
import type { AppNotification } from '@/lib/notifications';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  loading: boolean;
  unreadCount: number;
  onMarkAllRead: () => void | Promise<void>;
  onSelectNotification: (item: AppNotification) => void | Promise<void>;
}

type NotificationActor = {
  id?: string | null;
  display_name?: string | null;
  full_name?: string | null;
  username?: string | null;
  avatar_color?: string | null;
};

type ExtendedNotification = AppNotification & {
  actor_id?: string | null;
  target_user_id?: string | null;
  dedup_count?: number;
};

function kindMeta(kind: AppNotification['kind'] | string) {
  switch (kind) {
    case 'like':
      return { icon: Heart, label: 'liked your post', badgeClass: 'bg-rose-600' };
    case 'comment':
      return { icon: MessageCircle, label: 'commented on your post', badgeClass: 'bg-teal-700' };
    case 'reply':
      return { icon: Reply, label: 'replied to your comment', badgeClass: 'bg-amber-600' };
    case 'repost':
      return { icon: Repeat2, label: 'reposted your post', badgeClass: 'bg-emerald-700' };
    case 'follow':
      return { icon: UserPlus, label: 'started following you', badgeClass: 'bg-sky-700' };
    case 'share':
      return { icon: Share2, label: 'shared your post', badgeClass: 'bg-orange-600' };
    case 'family':
      return { icon: Users, label: 'sent a family update', badgeClass: 'bg-purple-700' };
    case 'help':
      return {
        icon: LifeBuoy,
        label: 'responded to your help request',
        badgeClass: 'bg-cyan-700',
      };
    default:
      return { icon: Bell, label: 'sent you an update', badgeClass: 'bg-slate-700' };
  }
}

function formatTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString();
}

function deduplicateNotifications(rawItems: AppNotification[]): ExtendedNotification[] {
  const seen = new Map<string, ExtendedNotification>();

  for (const item of rawItems) {
    const ext = item as ExtendedNotification;
    const actorObj = ext.actor as NotificationActor | null | undefined;
    const actorKey = actorObj?.id || ext.actor_id || actorObj?.username || 'anon';
    const kind = ext.kind || 'update';
    const shouldCollapse = kind === 'like' || kind === 'follow';
    const key = shouldCollapse
      ? `${kind}:${actorKey}:${ext.post_id || ext.target_user_id || 'global'}`
      : ext.id || `${kind}:${actorKey}:${ext.post_id || ''}:${ext.created_at || seen.size}`;

    const existing = seen.get(key);
    if (!existing) {
      seen.set(key, { ...ext, dedup_count: 1 });
    } else {
      existing.dedup_count = (existing.dedup_count ?? 1) + 1;
      if (!existing.read && !ext.read) {
        existing.read = false;
      }
      if (
        ext.created_at &&
        (!existing.created_at || new Date(ext.created_at) > new Date(existing.created_at))
      ) {
        existing.created_at = ext.created_at;
      }
    }
  }

  return Array.from(seen.values());
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  open,
  onClose,
  notifications,
  loading,
  unreadCount,
  onMarkAllRead,
  onSelectNotification,
}) => {
  const [markingAll, setMarkingAll] = useState(false);
  const [optimisticAllRead, setOptimisticAllRead] = useState(false);

  useEffect(() => {
    if (unreadCount > 0) {
      setOptimisticAllRead(false);
    }
  }, [unreadCount, notifications]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const items = useMemo(() => {
    const list = Array.isArray(notifications) ? notifications : [];
    return deduplicateNotifications(list);
  }, [notifications]);

  const effectiveUnreadCount = optimisticAllRead ? 0 : unreadCount;

  async function handleMarkAllClick() {
    if (markingAll || effectiveUnreadCount === 0) return;
    setMarkingAll(true);
    setOptimisticAllRead(true);
    try {
      await onMarkAllRead();
    } catch {
      setOptimisticAllRead(false);
    } finally {
      setMarkingAll(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-teal-800" />
            <h2 className="text-base font-semibold text-slate-900">Notifications</h2>
            {effectiveUnreadCount > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800 tabular-nums">
                {effectiveUnreadCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {effectiveUnreadCount > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={() => void handleMarkAllClick()}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-teal-800 hover:bg-teal-50 disabled:opacity-60"
              >
                {markingAll ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <CheckCheck className="h-3.5 w-3.5" />
                )}
                Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y">
          {loading && items.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">Loading...</div>
          ) : items.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No notifications yet.</div>
          ) : (
            items.map((item, idx) => {
              const { icon: Icon, label, badgeClass } = kindMeta(item?.kind ?? 'comment');
              const actor = item?.actor as NotificationActor | null | undefined;
              const actorName =
                actor?.display_name || actor?.full_name || actor?.username || 'Someone';
              const isUnread = !optimisticAllRead && !Boolean(item?.read);
              const timestamp = formatTime(item?.created_at);
              const repeatCount = item?.dedup_count ?? 1;

              return (
                <button
                  key={item?.id || `notif-${idx}`}
                  type="button"
                  onClick={() => void onSelectNotification(item)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
                    isUnread ? 'bg-teal-50/50' : 'bg-white'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ${
                      actor?.avatar_color ? '' : badgeClass
                    }`}
                    style={
                      actor?.avatar_color ? { backgroundColor: actor.avatar_color } : undefined
                    }
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-slate-800">
                      <span className="font-semibold">{actorName}</span> {label}
                      {repeatCount > 1 && (
                        <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                          ×{repeatCount}
                        </span>
                      )}
                    </p>
                    {item?.body && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.body}</p>
                    )}
                    {timestamp && (
                      <p className="mt-1 text-[11px] text-slate-400">{timestamp}</p>
                    )}
                  </div>
                  {isUnread && (
                    <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
