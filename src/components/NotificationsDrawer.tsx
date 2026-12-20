import React from 'react';
import { Bell, Heart, MessageCircle, Share2, UserPlus, CheckCheck, X } from 'lucide-react';
import type { AppNotification } from '@/lib/notifications';

interface NotificationsDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  loading: boolean;
  unreadCount: number;
  onMarkAllRead: () => void;
  onSelectNotification: (item: AppNotification) => void;
}

function kindMeta(kind: AppNotification['kind']) {
  switch (kind) {
    case 'like':
      return { icon: Heart, label: 'liked your post' };
    case 'comment':
      return { icon: MessageCircle, label: 'commented on your post' };
    case 'follow':
      return { icon: UserPlus, label: 'started following you' };
    case 'share':
      return { icon: Share2, label: 'shared your post' };
    case 'family':
      return { icon: UserPlus, label: 'sent a family update' };
    case 'help':
      return { icon: Bell, label: 'responded to your help request' };
  }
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
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-slate-800" />
            <h2 className="text-base font-semibold text-slate-900">Notifications</h2>
            {unreadCount > 0 && (
              <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-medium text-white">
                {unreadCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
              >
                <CheckCheck className="h-3.5 w-3.5" />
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
          {loading ? (
            <div className="p-6 text-center text-sm text-slate-500">Loading...</div>
          ) : notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">No notifications yet.</div>
          ) : (
            notifications.map((item) => {
              const { icon: Icon, label } = kindMeta(item.kind);
              const actorName =
                item.actor?.display_name || item.actor?.username || 'Someone';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectNotification(item)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-slate-50 ${
                    !item.read ? 'bg-blue-50/60' : 'bg-white'
                  }`}
                >
                  <div
                    className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white"
                    style={{ backgroundColor: item.actor?.avatar_color || '#2563eb' }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-slate-800">
                      <span className="font-semibold">{actorName}</span> {label}
                    </p>
                    {item.body && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.body}</p>
                    )}
                    <p className="mt-1 text-[11px] text-slate-400">
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  </div>
                  {!item.read && (
                    <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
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
