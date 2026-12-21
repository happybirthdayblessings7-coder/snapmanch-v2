import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export function useFollow(
  targetUserId: string | null,
  currentUserId: string | null,
  onError?: (msg: string) => void
) {
  const [following, setFollowing] = useState(false);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [busy, setBusy] = useState(false);

  const loadCounts = useCallback(async (userId: string) => {
    const [followersRes, followingRes] = await Promise.all([
      supabase
        .from('follows')
        .select('follower_id', { count: 'exact', head: true })
        .eq('following_id', userId),
      supabase
        .from('follows')
        .select('follower_id', { count: 'exact', head: true })
        .eq('follower_id', userId),
    ]);
    setCounts({
      followers: followersRes.count ?? 0,
      following: followingRes.count ?? 0,
    });
  }, []);

  useEffect(() => {
    if (!targetUserId) return;
    void loadCounts(targetUserId);
  }, [targetUserId, loadCounts]);

  useEffect(() => {
    if (!targetUserId || !currentUserId || targetUserId === currentUserId) {
      setFollowing(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('follows')
        .select('follower_id')
        .eq('follower_id', currentUserId)
        .eq('following_id', targetUserId)
        .maybeSingle();
      if (!cancelled) setFollowing(Boolean(data));
    })();
    return () => {
      cancelled = true;
    };
  }, [targetUserId, currentUserId]);

  const toggle = useCallback(async () => {
    if (!targetUserId || !currentUserId || targetUserId === currentUserId || busy) return;
    setBusy(true);
    const next = !following;
    setFollowing(next);
    setCounts((c) => ({ ...c, followers: Math.max(0, c.followers + (next ? 1 : -1)) }));

    try {
      if (next) {
        const { error } = await supabase.from('follows').insert({
          follower_id: currentUserId,
          following_id: targetUserId,
        });
        if (error && error.code !== '23505') throw error;
      } else {
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('follower_id', currentUserId)
          .eq('following_id', targetUserId);
        if (error) throw error;
      }
      await loadCounts(targetUserId);
    } catch (err) {
      setFollowing(!next);
      await loadCounts(targetUserId);
      const msg = err instanceof Error ? err.message : 'Follow action failed';
      console.error('Follow toggle error:', err);
      onError?.(msg);
    } finally {
      setBusy(false);
    }
  }, [targetUserId, currentUserId, busy, following, loadCounts, onError]);

  return { following, counts, toggle, busy };
}
