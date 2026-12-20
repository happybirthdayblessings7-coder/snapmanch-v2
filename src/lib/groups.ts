import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PostAuthor, Sanstha } from './types';

export type MemberRole = 'admin' | 'moderator' | 'editor' | 'member';
export type MemberStatus = 'approved' | 'pending' | 'declined';

export interface FamilyGroup {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  created_at: string;
  unique_id?: string | null;
  is_private?: boolean;
  description?: string | null;
  cover_url?: string | null;
}

export interface GroupMemberRow {
  group_id: string;
  user_id: string;
  role: MemberRole;
  status: MemberStatus;
  profile?: PostAuthor | null;
}

export function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
  return code;
}

async function attachProfiles(rows: Omit<GroupMemberRow, 'profile'>[]): Promise<GroupMemberRow[]> {
  const ids = [...new Set(rows.map((r) => r.user_id))];
  const byId = new Map<string, PostAuthor>();
  if (ids.length) {
    const { data } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_color')
      .in('id', ids);
    for (const p of (data ?? []) as PostAuthor[]) byId.set(p.id, p);
  }
  return rows.map((r) => ({ ...r, profile: byId.get(r.user_id) ?? null }));
}

export async function createFamilyGroup(name: string, isPrivate = false): Promise<FamilyGroup | null> {
  const { data: uid } = await supabase.rpc('next_entity_id', { prefix: 'SM-F' });
  const { data: group, error } = await supabase
    .from('family_groups')
    .insert({ name: name.trim(), invite_code: generateInviteCode(), unique_id: uid as string | undefined, is_private: isPrivate })
    .select()
    .maybeSingle();
  if (error || !group) {
    console.error('Failed to create family group:', error?.message);
    return null;
  }
  const { error: memberError } = await supabase.from('family_group_members').insert({
    group_id: group.id,
    role: 'admin',
    status: 'approved',
  });
  if (memberError) console.error('Failed to seed admin member:', memberError.message);
  return group as FamilyGroup;
}

export async function joinFamilyGroupByCode(code: string): Promise<{ ok: boolean; message: string }> {
  const { error } = await supabase.rpc('join_family_group', { p_code: code });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'ok' };
}

export async function joinSansthaByCode(code: string): Promise<{ ok: boolean; message: string }> {
  const { error } = await supabase.rpc('join_sanstha_by_code', { p_code: code });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: 'ok' };
}

export async function setMemberStatus(groupId: string, userId: string, status: MemberStatus): Promise<void> {
  const { error } = await supabase
    .from('family_group_members')
    .update({ status })
    .eq('group_id', groupId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function setMemberRole(groupId: string, userId: string, role: MemberRole): Promise<void> {
  const { error } = await supabase
    .from('family_group_members')
    .update({ role })
    .eq('group_id', groupId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function removeGroupMember(groupId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('family_group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function setSansthaMemberStatus(sansthaId: string, userId: string, status: MemberStatus): Promise<void> {
  const { error } = await supabase
    .from('sanstha_members')
    .update({ status })
    .eq('sanstha_id', sansthaId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function setSansthaMemberRole(sansthaId: string, userId: string, role: MemberRole): Promise<void> {
  const { error } = await supabase
    .from('sanstha_members')
    .update({ role })
    .eq('sanstha_id', sansthaId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function removeSansthaMember(sansthaId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('sanstha_members')
    .delete()
    .eq('sanstha_id', sansthaId)
    .eq('user_id', userId);
  if (error) throw error;
}

export function useMyFamilyGroups(currentUserId: string | null) {
  const [groups, setGroups] = useState<FamilyGroup[]>([]);
  const [myRoles, setMyRoles] = useState<Record<string, { role: MemberRole; status: MemberStatus }>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!currentUserId) {
      setGroups([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data: memberRows } = await supabase
      .from('family_group_members')
      .select('group_id, role, status')
      .eq('user_id', currentUserId);
    const roles: Record<string, { role: MemberRole; status: MemberStatus }> = {};
    const approvedIds: string[] = [];
    for (const r of (memberRows ?? []) as { group_id: string; role: MemberRole; status: MemberStatus }[]) {
      roles[r.group_id] = { role: r.role, status: r.status };
      if (r.status === 'approved') approvedIds.push(r.group_id);
    }
    if (!approvedIds.length) {
      setGroups([]);
      setMyRoles(roles);
      setLoading(false);
      return;
    }
    const { data: groupRows } = await supabase
      .from('family_groups')
      .select('id, name, invite_code, created_by, created_at')
      .in('id', approvedIds)
      .order('created_at', { ascending: false });
    setGroups((groupRows ?? []) as FamilyGroup[]);
    setMyRoles(roles);
    setLoading(false);
  }, [currentUserId]);

  useEffect(() => {
    load();
  }, [load]);

  return { groups, myRoles, loading, reload: load };
}

export function useGroupMembers(groupId: string | null) {
  const [members, setMembers] = useState<GroupMemberRow[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!groupId) {
      setMembers([]);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('family_group_members')
      .select('group_id, user_id, role, status')
      .eq('group_id', groupId)
      .order('created_at', { ascending: true });
    setMembers(await attachProfiles((data ?? []) as Omit<GroupMemberRow, 'profile'>[]));
    setLoading(false);
  }, [groupId]);

  useEffect(() => {
    load();
  }, [load]);

  return { members, loading, reload: load };
}

export function useSansthaMembers(sansthaId: string | null) {
  const [members, setMembers] = useState<GroupMemberRow[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!sansthaId) {
      setMembers([]);
      return;
    }
    setLoading(true);
    const { data } = await supabase
      .from('sanstha_members')
      .select('sanstha_id, user_id, role, status')
      .eq('sanstha_id', sansthaId)
      .order('created_at', { ascending: true });
    const rows = ((data ?? []) as { sanstha_id: string; user_id: string; role: MemberRole; status: MemberStatus }[]).map(
      (r) => ({ group_id: r.sanstha_id, user_id: r.user_id, role: r.role, status: r.status }),
    );
    setMembers(await attachProfiles(rows));
    setLoading(false);
  }, [sansthaId]);

  useEffect(() => {
    load();
  }, [load]);

  return { members, loading, reload: load };
}

export async function createSansthaWithPrivacy(
  userId: string,
  name: string,
  emoji: string,
  color: string,
  description: string,
  city: string,
  isPrivate: boolean,
): Promise<Sanstha | null> {
  const { data: uid } = await supabase.rpc('next_entity_id', { prefix: 'SM-C' });
  const { data, error } = await supabase
    .from('sansthas')
    .insert({
      name,
      emoji,
      color,
      description: description || null,
      city: city || null,
      created_by: userId,
      is_private: isPrivate,
      invite_code: generateInviteCode(),
      unique_id: uid as string | undefined,
    })
    .select()
    .maybeSingle();
  if (error || !data) {
    console.error('Failed to create community:', error?.message);
    return null;
  }
  return data as Sanstha;
}

export async function searchPublicSansthas(q: string): Promise<Sanstha[]> {
  const clean = q.trim().replace(/[%_,()]/g, '');
  if (!clean) return [];
  const { data, error } = await supabase
    .from('sansthas')
    .select('id, name, description, category, city, emoji, color, created_by, created_at, is_private, invite_code')
    .eq('is_private', false)
    .or(`name.ilike.%${clean}%,city.ilike.%${clean}%,category.ilike.%${clean}%`)
    .limit(12);
  if (error) {
    console.error('Community search failed:', error.message);
    return [];
  }
  return (data ?? []) as Sanstha[];
}
