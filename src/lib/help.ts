import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PostAuthor } from './types';

export type HelpCategory = 'general' | 'blood' | 'lost' | 'urgent';

export interface HelpRequest {
  id: string;
  user_id: string;
  title: string;
  description: string;
  city: string;
  contact_note: string | null;
  status: string;
  urgent: boolean;
  category: HelpCategory;
  created_at: string;
  profile: PostAuthor | null;
}

export interface HelpRequestRow {
  id: string;
  user_id: string;
  title: string;
  description: string;
  city: string;
  contact_note: string | null;
  status: string;
  urgent: boolean;
  category: HelpCategory;
  created_at: string;
}

export async function createHelpRequest(input: {
  title: string;
  description: string;
  city: string;
  contactNote: string;
  urgent: boolean;
  category: HelpCategory;
}): Promise<void> {
  const { error } = await supabase.from('help_requests').insert({
    title: input.title.trim(),
    description: input.description.trim(),
    city: input.city.trim(),
    contact_note: input.contactNote.trim() || null,
    urgent: input.urgent,
    category: input.category,
  });
  if (error) throw error;
}

export async function setHelpRequestUrgent(id: string, urgent: boolean): Promise<void> {
  const { error } = await supabase.from('help_requests').update({ urgent }).eq('id', id);
  if (error) throw error;
}

export async function closeHelpRequest(id: string, closed: boolean): Promise<void> {
  const { error } = await supabase
    .from('help_requests')
    .update({ status: closed ? 'closed' : 'open' })
    .eq('id', id);
  if (error) throw error;
}

export async function reportHelpRequest(id: string, reason: string, details: string): Promise<void> {
  const { error } = await supabase.from('reports').insert({
    target_type: 'help_request',
    help_request_id: id,
    reason,
    details: details.trim() || null,
  });
  if (error) throw error;
}

export async function hiddenHelpRequestIds(): Promise<Set<string>> {
  const { data } = await supabase.rpc('hidden_help_request_ids');
  return new Set((data ?? []) as string[]);
}

export async function toggleIHelped(requestId: string, userId: string, currentlyHelped: boolean): Promise<void> {
  if (currentlyHelped) {
    const { error } = await supabase
      .from('help_responses')
      .delete()
      .eq('help_request_id', requestId)
      .eq('user_id', userId);
    if (error) throw error;
    return;
  }
  const { data: req } = await supabase
    .from('help_requests')
    .select('user_id')
    .eq('id', requestId)
    .maybeSingle();
  const { error } = await supabase.from('help_responses').insert({ help_request_id: requestId });
  if (error) throw error;
  if (req?.user_id && req.user_id !== userId) {
    const { sendNotification } = await import('./notifications');
    await sendNotification({ userId: req.user_id, actorId: userId, kind: 'help' });
  }
}

export async function myHelpedRequestIds(userId: string): Promise<Set<string>> {
  const { data } = await supabase
    .from('help_responses')
    .select('help_request_id')
    .eq('user_id', userId);
  return new Set((data ?? []).map((r) => r.help_request_id));
}

export function useHelpRequests(cityFilter: string | null, categoryFilter: HelpCategory | 'all') {
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('help_requests')
      .select('id, user_id, title, description, city, contact_note, status, urgent, category, created_at')
      .order('created_at', { ascending: false })
      .limit(100);
    if (categoryFilter !== 'all') query = query.eq('category', categoryFilter);
    const { data, error } = await query;
    if (error) {
      console.error('Failed to load help requests:', error.message);
      setRequests([]);
      setLoading(false);
      return;
    }
    const rows = (data ?? []) as unknown as HelpRequestRow[];
    const userIds = [...new Set(rows.map((r) => r.user_id))];
    const profilesById = new Map<string, PostAuthor>();
    if (userIds.length) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_color')
        .in('id', userIds);
      for (const p of (profiles ?? []) as PostAuthor[]) profilesById.set(p.id, p);
    }
    const withProfiles = rows.map((r) => ({ ...r, profile: profilesById.get(r.user_id) ?? null }));
    setRequests(cityFilter ? withProfiles.filter((r) => r.city.toLowerCase() === cityFilter.toLowerCase()) : withProfiles);
    setLoading(false);
  }, [cityFilter, categoryFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return { requests, loading, reload: load };
}
