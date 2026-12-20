import { useState } from 'react';
import { Bell } from 'lucide-react';
import { useNotifications, type AppNotification } from '@/lib/notifications';
import { NotificationsDrawer } from '@/components/NotificationsDrawer';

interface NotificationBellProps {
  currentUserId: string | null;
  onOpenPost?: (postId: string) => void;
  onOpenProfile?: (userId: string) => void;
}

export default function NotificationBell({
  currentUserId,
  onOpenPost,
  onOpenProfile,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const { notifications, loading, unreadCount, markAllRead } = useNotifications(currentUserId);

  if (!currentUserId) return null;

  function handleSelect(item: AppNotification) {
    setOpen(false);
    if (item.post_id && onOpenPost) {
      onOpenPost(item.post_id);
      return;
    }
    if (item.kind === 'follow' && item.actor?.id && onOpenProfile) {
      onOpenProfile(item.actor.id);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Notifications"
        className="relative p-2 rounded-full text-slate-600 hover:bg-slate-100 hover:text-teal-800 transition"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <NotificationsDrawer
        open={open}
        onClose={() => setOpen(false)}
        notifications={notifications}
        loading={loading}
        unreadCount={unreadCount}
        onMarkAllRead={markAllRead}
        onSelectNotification={handleSelect}
      />
    </>
  );
}
