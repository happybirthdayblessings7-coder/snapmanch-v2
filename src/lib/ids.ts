import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { PostAuthor, Profile } from './types';
import type { FamilyGroup } from './groups';

export type IdPrefix = 'SM-U' | 'SM-F' | 'SM-C' | 'SM-E';

export interface EntityHit {
  type: 'user' | 'family' | 'community' | 'event';
  id: string;
  unique_id: string;
  name: string;
  sub: string;
}

/** Look up a user / family / community / event by its unique ID (SM-U-10001 etc.). */
export async function lookupByUniqueId(rawId: string): Promise<EntityHit | null> {
  const id = rawId.trim().toUpperCase();
  if (!/^SM-[UFCE]-\d{1,7}$/.test(id)) return null;

  if (id.startsWith('SM-U')) {
    const { data } = await supabase
      .from('profiles')
      .select('id, unique_id, username, display_name, city')
      .eq('unique_id', id)
      .maybeSingle();
    if (!data) return null;
    const p = data as { id: string; unique_id: string; username: string; display_name: string | null; city: string | null };
    return { type: 'user', id: p.id, unique_id: p.unique_id, name: p.display_name || p.username, sub: p.city ?? '' };
  }
  if (id.startsWith('SM-F')) {
    const { data } = await supabase.from('family_groups').select('*').eq('unique_id', id).maybeSingle();
    if (!data) return null;
    const g = data as FamilyGroup & { description?: string | null };
    return { type: 'family', id: g.id, unique_id: g.unique_id ?? id, name: g.name, sub: g.description ?? '' };
  }
  if (id.startsWith('SM-C')) {
    const { data } = await supabase.from('sansthas').select('*').eq('unique_id', id).maybeSingle();
    if (!data) return null;
    const s = data as { id: string; unique_id: string; name: string; city: string | null; is_private: boolean };
    return { type: 'community', id: s.id, unique_id: s.unique_id, name: s.name, sub: s.city ?? (s.is_private ? 'Private' : 'Public') };
  }
  const { data } = await supabase.from('events').select('*').eq('unique_id', id).maybeSingle();
  if (!data) return null;
  const e = data as { id: string; unique_id: string; name: string; event_date: string | null };
  return { type: 'event', id: e.id, unique_id: e.unique_id, name: e.name, sub: e.event_date ?? '' };
}

// ---------- Bookmarks ----------

export async function mySavedPostIds(): Promise<Set<string>> {
  const { data } = await supabase.from('post_saves').select('post_id');
  return new Set((data ?? []).map((r) => r.post_id));
}

export async function toggleSave(postId: string, currentlySaved: boolean): Promise<void> {
  if (currentlySaved) {
    const { error } = await supabase.from('post_saves').delete().eq('post_id', postId);
    if (error) throw error;
    return;
  }
  const { error } = await supabase.from('post_saves').insert({ post_id: postId });
  if (error) throw error;
}

export function useSavedPosts() {
  const [posts, setPosts] = useState<import('./types').Post[] | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data: saves } = await supabase.from('post_saves').select('post_id').order('created_at', { ascending: false });
    const ids = (saves ?? []).map((s) => s.post_id);
    if (!ids.length) {
      setPosts([]);
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('posts')
      .select(
        `id, user_id, image_url, caption, sanstha_id, created_at, visibility, mood, unlock_at, scheduled_at, family_id, is_notice, event_code,
         post_likes(user_id),
         comments(count)`,
      )
      .in('id', ids)
      .limit(100);
    const { attachPostRelations } = await import('./posts');
    setPosts(await attachPostRelations((data ?? []) as never[]));
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { posts, loading, reload: load };
}

// ---------- Blocks & mutes (local, zero-burn) ----------

const BLOCK_KEY = 'snapmanch-blocked';
const MUTE_KEY = 'snapmanch-muted';

function readSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function writeSet(key: string, s: Set<string>) {
  try {
    localStorage.setItem(key, JSON.stringify([...s]));
  } catch {
    // storage unavailable
  }
}

export function useBlockedUsers() {
  const [blocked, setBlocked] = useState<Set<string>>(() => readSet(BLOCK_KEY));
  const [muted, setMuted] = useState<Set<string>>(() => readSet(MUTE_KEY));

  const block = (userId: string) =>
    setBlocked((prev) => {
      const next = new Set(prev).add(userId);
      writeSet(BLOCK_KEY, next);
      return next;
    });
  const unblock = (userId: string) =>
    setBlocked((prev) => {
      const next = new Set(prev);
      next.delete(userId);
      writeSet(BLOCK_KEY, next);
      return next;
    });
  const mute = (userId: string) =>
    setMuted((prev) => {
      const next = new Set(prev).add(userId);
      writeSet(MUTE_KEY, next);
      return next;
    });
  const unmute = (userId: string) =>
    setMuted((prev) => {
      const next = new Set(prev);
      next.delete(userId);
      writeSet(MUTE_KEY, next);
      return next;
    });

  return { blocked, muted, block, unblock, mute, unmute };
}
