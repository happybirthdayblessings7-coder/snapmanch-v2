import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PostAuthor } from './types';

export type NotificationKind =
  | 'like'
  | 'comment'
  | 'reply'
  | 'follow'
  | 'share'
  | 'repost'
  | 'family'
  | 'help';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  actor: PostAuthor | null;
  post_id: string | null;
  comment_id?: string | null;
  body: string | null;
  read: boolean;
  created_at: string;
}

const READ_CACHE_PREFIX = 'snapmanch_notif_read_v1_';

function getCachedReadIds(userId: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(`${READ_CACHE_PREFIX}${userId}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
  } catch {
    return new Set();
  }
}

function setCachedReadIds(userId: string, ids: Iterable<string>) {
  if (typeof window === 'undefined') return;
  try {
    const arr = Array.from(new Set(ids)).slice(-500);
    window.localStorage.setItem(`${READ_CACHE_PREFIX}${userId}`, JSON.stringify(arr));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeKind(raw: unknown): NotificationKind {
  const val = String(raw ?? '').toLowerCase().trim();
  if (val === 'like' || val === 'post_like') return 'like';
  if (val === 'comment') return 'comment';
  if (val === 'reply' || val === 'comment_reply') return 'reply';
  if (val === 'follow') return 'follow';
  if (val === 'share') return 'share';
  if (val === 'repost') return 'repost';
  if (val === 'family') return 'family';
  if (val === 'help') return 'help';
  return 'comment';
}

export async function sendNotification(input: {
  userId: string;
  actorId: string;
  kind: NotificationKind;
  postId?: string | null;
  commentId?: string | null;
  body?: string | null;
}): Promise<void> {
  if (!input.userId || !input.actorId || input.userId === input.actorId) return;
  const payload: Record<string, unknown> = {
    user_id: input.userId,
    recipient_id: input.userId,
    actor_id: input.actorId,
    kind: input.kind,
    post_id: input.postId ?? null,
    body: input.body ?? null,
    read: false,
    is_read: false,
  };
  if (input.commentId) payload.comment_id = input.commentId;

  const { error } = await supabase.from('notifications').insert(payload);
  // Non-fatal: a failed notification should never break the action itself.
  if (error) console.error('Failed to send notification:', error.message);
}

export async function recordPostShare(postId: string): Promise<void> {
  const { error } = await supabase.rpc('record_post_share', { p_post_id: postId });
  if (error) console.warn('recordPostShare failed:', error.message);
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
      .select('*')
      .or(`user_id.eq.${currentUserId},recipient_id.eq.${currentUserId}`)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      console.error('Failed to load notifications:', error.message);
      setNotifications([]);
      setLoading(false);
      return;
    }

    const rawRows = (data ?? []) as Record<string, unknown>[];
    const actorIds = [
      ...new Set(
        rawRows
          .map((r) => r.actor_id)
          .filter((id): id is string => typeof id === 'string' && id.length > 0)
      ),
    ];

    const byId = new Map<string, PostAuthor>();
    if (actorIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_color')
        .in('id', actorIds);
      for (const p of (profiles ?? []) as PostAuthor[]) byId.set(p.id, p);
    }

    const cachedRead = getCachedReadIds(currentUserId);
    const dbReadIds: string[] = [];

    const mapped: AppNotification[] = rawRows.map((r) => {
      const id = String(r.id ?? '');
      const actorId = typeof r.actor_id === 'string' ? r.actor_id : '';
      const dbRead = Boolean(r.read ?? r.is_read ?? false);
      if (dbRead && id) dbReadIds.push(id);

      return {
        id,
        kind: normalizeKind(r.kind ?? r.type),
        actor: actorId ? byId.get(actorId) ?? ({ id: actorId } as PostAuthor) : null,
        post_id: typeof r.post_id === 'string' ? r.post_id : null,
        comment_id: typeof r.comment_id === 'string' ? r.comment_id : null,
        body: typeof r.body === 'string' ? r.body : typeof r.message === 'string' ? r.message : null,
        read: dbRead || (id ? cachedRead.has(id) : false),
        created_at: String(r.created_at ?? new Date().toISOString()),
      };
    });

    if (dbReadIds.length > 0) {
      setCachedReadIds(currentUserId, [...cachedRead, ...dbReadIds]);
    }

    setNotifications(mapped);
    setLoading(false);
  }, [currentUserId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!currentUserId) return;

    const channel = supabase
      .channel(`notifications-live:${currentUserId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
        },
        (payload) => {
          const row = (payload.new ?? payload.old) as Record<string, unknown> | null;
          const matchesUser =
            row &&
            (row.user_id === currentUserId || row.recipient_id === currentUserId);
          if (matchesUser) {
            void load();
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [currentUserId, load]);

  const markAllRead = useCallback(async () => {
    if (!currentUserId) return;

    const allIds = notifications.map((n) => n.id).filter(Boolean);
    setCachedReadIds(currentUserId, [...getCachedReadIds(currentUserId), ...allIds]);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));

    const { error: rpcError } = await supabase.rpc('mark_all_notifications_read');
    if (rpcError) {
      const nowIso = new Date().toISOString();
      await supabase
        .from('notifications')
        .update({ read: true, is_read: true, read_at: nowIso })
        .or(`user_id.eq.${currentUserId},recipient_id.eq.${currentUserId}`)
        .eq('read', false);
    }
  }, [currentUserId, notifications]);

  const markOneRead = useCallback(
    async (notificationId: string) => {
      if (!currentUserId || !notificationId) return;
      setCachedReadIds(currentUserId, [...getCachedReadIds(currentUserId), notificationId]);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n))
      );

      await supabase
        .from('notifications')
        .update({ read: true, is_read: true, read_at: new Date().toISOString() })
        .eq('id', notificationId);
    },
    [currentUserId]
  );

  const unreadCount = notifications.reduce((acc, n) => (n.read ? acc : acc + 1), 0);

  return {
    notifications,
    loading,
    reload: load,
    markAllRead,
    markOneRead,
    unreadCount,
  };
}

/** Verified Helper = has responded "I helped" on someone else's request. */
export async function getVerifiedHelperIds(): Promise<Set<string>> {
  const { data } = await supabase.from('help_responses').select('user_id');
  return new Set((data ?? []).map((r) => r.user_id));
}
