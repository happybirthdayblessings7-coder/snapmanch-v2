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

  const loadRelation = useCallback(async (viewerId: string, targetId: string) => {
    if (!viewerId || !targetId || viewerId === targetId) {
      setFollowing(false);
      return;
    }
    const { data, error } = await supabase
      .from('follows')
      .select('follower_id')
      .eq('follower_id', viewerId)
      .eq('following_id', targetId)
      .maybeSingle();
    if (error) {
      console.error('Follow relation check error:', error);
      return;
    }
    setFollowing(Boolean(data));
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
      const { data, error } = await supabase
        .from('follows')
        .select('follower_id')
        .eq('follower_id', currentUserId)
        .eq('following_id', targetUserId)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        console.error('Follow relation check error:', error);
        return;
      }
      setFollowing(Boolean(data));
    })();
    return () => {
      cancelled = true;
    };
  }, [targetUserId, currentUserId]);

  const toggle = useCallback(async () => {
    if (!targetUserId || !currentUserId || targetUserId === currentUserId || busy) return;
    setBusy(true);
    const prevFollowing = following;
    const next = !prevFollowing;
    setFollowing(next);
    setCounts((c) => ({
      ...c,
      followers: Math.max(0, c.followers + (next ? 1 : -1)),
    }));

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
      await Promise.all([loadCounts(targetUserId), loadRelation(currentUserId, targetUserId)]);
    } catch (err) {
      setFollowing(prevFollowing);
      await Promise.all([loadCounts(targetUserId), loadRelation(currentUserId, targetUserId)]);
      const msg = err instanceof Error ? err.message : 'Follow action failed';
      console.error('Follow toggle error:', err);
      onError?.(msg);
    } finally {
      setBusy(false);
    }
  }, [targetUserId, currentUserId, busy, following, loadCounts, loadRelation, onError]);

  const refresh = useCallback(async () => {
    if (!targetUserId) return;
    await loadCounts(targetUserId);
    if (currentUserId && currentUserId !== targetUserId) {
      await loadRelation(currentUserId, targetUserId);
    }
  }, [targetUserId, currentUserId, loadCounts, loadRelation]);

  return { following, counts, toggle, busy, refresh };
}
