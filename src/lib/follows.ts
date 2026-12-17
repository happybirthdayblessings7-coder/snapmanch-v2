import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export function useFollow(targetUserId: string | null, currentUserId: string | null) {
  const [following, setFollowing] = useState(false);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [busy, setBusy] = useState(false);

  const loadCounts = useCallback(async (userId: string) => {
    const [followersRes, followingRes] = await Promise.all([
      supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', userId),
      supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('follower_id', userId),
    ]);
    setCounts({
      followers: followersRes.count ?? 0,
      following: followingRes.count ?? 0,
    });
  }, []);

  useEffect(() => {
    if (!targetUserId) return;
    loadCounts(targetUserId);
  }, [targetUserId, loadCounts]);

  useEffect(() => {
    if (!targetUserId || !currentUserId || targetUserId === currentUserId) {
      setFollowing(false);
      return;
    }
    (async () => {
      const { data } = await supabase
        .from('follows')
        .select('follower_id')
        .eq('follower_id', currentUserId)
        .eq('following_id', targetUserId)
        .maybeSingle();
      setFollowing(!!data);
    })();
  }, [targetUserId, currentUserId]);

  const toggle = useCallback(async () => {
    if (!targetUserId || !currentUserId || targetUserId === currentUserId || busy) return;
    setBusy(true);
    // Optimistic update.
    const next = !following;
    setFollowing(next);
    setCounts((c) => ({ ...c, followers: c.followers + (next ? 1 : -1) }));
    if (next) {
      const { error } = await supabase.from('follows').insert({ following_id: targetUserId });
      if (error) {
        setFollowing(!next);
        setCounts((c) => ({ ...c, followers: c.followers - 1 }));
      }
    } else {
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', currentUserId)
        .eq('following_id', targetUserId);
      if (error) {
        setFollowing(!next);
        setCounts((c) => ({ ...c, followers: c.followers + 1 }));
      }
    }
    setBusy(false);
  }, [targetUserId, currentUserId, busy, following]);

  return { following, counts, toggle, busy };
}
