import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PostAuthor } from './types';

export interface HelpRequest {
  id: string;
  user_id: string;
  title: string;
  description: string;
  city: string;
  contact_note: string | null;
  status: string;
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
  created_at: string;
}

export async function createHelpRequest(input: {
  title: string;
  description: string;
  city: string;
  contactNote: string;
}): Promise<void> {
  const { error } = await supabase.from('help_requests').insert({
    title: input.title.trim(),
    description: input.description.trim(),
    city: input.city.trim(),
    contact_note: input.contactNote.trim() || null,
  });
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

export function useHelpRequests(cityFilter: string | null) {
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('help_requests')
      .select('id, user_id, title, description, city, contact_note, status, created_at')
      .order('created_at', { ascending: false })
      .limit(100);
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
  }, [cityFilter]);

  useEffect(() => {
    load();
  }, [load]);

  return { requests, loading, reload: load };
}
