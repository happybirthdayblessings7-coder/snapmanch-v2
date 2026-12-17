import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PostAuthor } from './types';

export interface FamilyMember {
  id: string;
  member_id: string;
  profile: PostAuthor | null;
}

/** Fetch the current user's family circle (profiles of approved members). */
export function useFamilyCircle(currentUserId: string | null) {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!currentUserId) {
      setMembers([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from('family_members')
      .select('id, member_id')
      .eq('owner_id', currentUserId)
      .order('created_at', { ascending: true });
    if (error) {
      console.error('Failed to load family circle:', error.message);
      setMembers([]);
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as { id: string; member_id: string }[];
    if (!rows.length) {
      setMembers([]);
      setLoading(false);
      return;
    }
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_color')
      .in('id', rows.map((r) => r.member_id));
    const byId = new Map<string, PostAuthor>((profiles ?? []).map((p) => [p.id, p as PostAuthor]));
    setMembers(rows.map((r) => ({ id: r.id, member_id: r.member_id, profile: byId.get(r.member_id) ?? null })));
    setLoading(false);
  }, [currentUserId]);

  useEffect(() => {
    load();
  }, [load]);

  const add = useCallback(
    async (memberId: string, memberName: string, notify: (msg: string) => void): Promise<boolean> => {
      if (!currentUserId) return false;
      const { error } = await supabase.from('family_members').insert({ member_id: memberId });
      if (error) {
        notify(error.message.includes('duplicate') ? `${memberName} is already in your family circle.` : 'Could not add family member.');
        return false;
      }
      const { sendNotification } = await import('./notifications');
      await sendNotification({ userId: memberId, actorId: currentUserId, kind: 'family' });
      await load();
      return true;
    },
    [currentUserId, load]
  );

  const remove = useCallback(
    async (edgeId: string) => {
      await supabase.from('family_members').delete().eq('id', edgeId);
      await load();
    },
    [load]
  );

  return { members, loading, reload: load, add, remove };
}

/** Check whether a target user is in the current user's family circle. */
export async function isInMyFamilyCircle(currentUserId: string, otherId: string): Promise<boolean> {
  const { data } = await supabase
    .from('family_members')
    .select('id')
    .eq('owner_id', currentUserId)
    .eq('member_id', otherId)
    .maybeSingle();
  return !!data;
}
