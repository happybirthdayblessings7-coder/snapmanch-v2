import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';

export interface Story {
  id: string;
  user_id: string;
  image_url: string;
  caption: string | null;
  created_at: string;
  expires_at: string;
  profile: Profile | null;
}

export interface StoryGroup {
  userId: string;
  username: string;
  displayName: string;
  avatarColor: string;
  stories: Story[];
}

export async function uploadStoryImage(file: File): Promise<string> {
  const { data: sessionData } = await supabase.auth.getSession();
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error('Not signed in');

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const path = `${userId}/stories/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error: uploadError } = await supabase.storage.from('posts').upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (uploadError) throw uploadError;

  const { data: urlData } = supabase.storage.from('posts').getPublicUrl(path);
  return urlData.publicUrl;
}

export async function createStory(imageUrl: string, caption: string): Promise<void> {
  const { error } = await supabase.from('stories').insert({ image_url: imageUrl, caption: caption.trim() || null });
  if (error) throw error;
}

export function useStories(currentUserId: string) {
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    // stories.user_id references auth.users, not public.profiles, so the
    // profile must be fetched separately rather than through an embedded join.
    const { data, error } = await supabase
      .from('stories')
      .select('id, user_id, image_url, caption, created_at, expires_at')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: true });
    if (error) {
      console.error('Failed to load stories:', error.message);
      setGroups([]);
      setLoading(false);
      return;
    }

    const rows = (data ?? []) as unknown as Story[];
    const userIds = [...new Set(rows.map((r) => r.user_id))];
    const profilesById = new Map<string, Profile>();
    if (userIds.length) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, username, display_name, bio, avatar_color, created_at')
        .in('id', userIds);
      for (const p of (profiles ?? []) as Profile[]) profilesById.set(p.id, p);
    }

    const byUser = new Map<string, StoryGroup>();
    for (const row of rows) {
      const existing = byUser.get(row.user_id);
      if (existing) {
        existing.stories.push(row);
      } else {
        byUser.set(row.user_id, {
          userId: row.user_id,
          username: profilesById.get(row.user_id)?.username ?? 'unknown',
          displayName:
            profilesById.get(row.user_id)?.display_name ?? profilesById.get(row.user_id)?.username ?? 'unknown',
          avatarColor: profilesById.get(row.user_id)?.avatar_color ?? 'from-teal-600 to-teal-800',
          stories: [row],
        });
      }
    }

    // Current user's stories first, then others by recency.
    setGroups([...byUser.values()].sort((a, b) => (a.userId === currentUserId ? -1 : b.userId === currentUserId ? 1 : 0)));
    setLoading(false);
  }, [currentUserId]);

  useEffect(() => {
    load();
  }, [load]);

  const deleteStory = useCallback(async (storyId: string) => {
    await supabase.from('stories').delete().eq('id', storyId);
  }, []);

  return { groups, loading, reload: load, deleteStory };
}
