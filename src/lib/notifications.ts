import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PostAuthor } from './types';

export type NotificationKind = 'like' | 'comment' | 'follow' | 'family' | 'help';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  actor: PostAuthor | null;
  post_id: string | null;
  body: string | null;
  read: boolean;
  created_at: string;
}

export async function sendNotification(input: {
  userId: string;
  actorId: string;
  kind: NotificationKind;
  postId?: string | null;
  body?: string | null;
}): Promise<void> {
  if (input.userId === input.actorId) return;
  const { error } = await supabase.from('notifications').insert({
    user_id: input.userId,
    actor_id: input.actorId,
    kind: input.kind,
    post_id: input.postId ?? null,
    body: input.body ?? null,
  });
  // Non-fatal: a failed notification should never break the action itself.
  if (error) console.error('Failed to send notification:', error.message);
}

export function useNotifications(currentUserId: string | null) {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!currentUserId) {
      setNotifications([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('notifications')
      .select('id, kind, actor_id, post_id, body, read, created_at')
      .eq('user_id', currentUserId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) {
      console.error('Failed to load notifications:', error.message);
      setNotifications([]);
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as (Omit<AppNotification, 'actor'> & { actor_id: string })[];
    const actorIds = [...new Set(rows.map((r) => r.actor_id))];
    const byId = new Map<string, PostAuthor>();
    if (actorIds.length) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_color')
        .in('id', actorIds);
      for (const p of (profiles ?? []) as PostAuthor[]) byId.set(p.id, p);
    }
    setNotifications(rows.map((r) => ({ ...r, actor: byId.get(r.actor_id) ?? null })));
    setLoading(false);
  }, [currentUserId]);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = useCallback(async () => {
    if (!currentUserId) return;
    await supabase.from('notifications').update({ read: true }).eq('user_id', currentUserId).eq('read', false);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, [currentUserId]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return { notifications, loading, reload: load, markAllRead, unreadCount };
}

/** Verified Helper = has responded "I helped" on someone else's request. */
export async function getVerifiedHelperIds(): Promise<Set<string>> {
  const { data } = await supabase.from('help_responses').select('user_id');
  return new Set((data ?? []).map((r) => r.user_id));
}
