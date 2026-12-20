import { supabase } from '@/lib/supabase';
import type { Post, PostAuthor, Sanstha } from './types';

export interface PostRow {
  id: string;
  user_id: string;
  image_url: string | null;
  caption: string | null;
  sanstha_id: string | null;
  visibility: 'public' | 'family';
  mood: string | null;
  unlock_at: string | null;
  scheduled_at: string | null;
  family_id: string | null;
  is_notice: boolean;
  event_code: string | null;
  created_at: string;
  post_likes: { user_id: string }[];
  comments: { count: number }[];
}

export interface CommentRow {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
}

export async function attachPostRelations(rows: PostRow[]): Promise<Post[]> {
  if (!rows.length) return [];
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const sansthaIds = [...new Set(rows.map((r) => r.sanstha_id).filter((x): x is string => !!x))];

  const profilesPromise = supabase
    .from('profiles')
    .select('id, username, display_name, avatar_color')
    .in('id', userIds);
  const sansthasPromise = sansthaIds.length
    ? supabase.from('sansthas').select('id, name, description, category, city, emoji, color, created_by, created_at, is_private, invite_code').in('id', sansthaIds)
    : Promise.resolve({ data: [] as unknown as Sanstha[], error: null });

  const [profilesRes, sansthasRes] = await Promise.all([profilesPromise, sansthasPromise]);

  const profileMap = new Map<string, PostAuthor>((profilesRes.data ?? []).map((p) => [p.id, p]));
  const sansthaMap = new Map<string, Sanstha>((sansthasRes.data ?? []).map((s) => [s.id, s]));

  return rows.map((r) => ({
    ...r,
    profile: profileMap.get(r.user_id) ?? null,
    sanstha: r.sanstha_id ? sansthaMap.get(r.sanstha_id) ?? null : null,
  })) as unknown as Post[];
}

export async function attachCommentProfiles(rows: CommentRow[]): Promise<(CommentRow & { profile: PostAuthor | null })[]> {
  if (!rows.length) return [];
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data } = await supabase.from('profiles').select('id, username, display_name, avatar_color').in('id', userIds);
  const profileMap = new Map<string, PostAuthor>((data ?? []).map((p) => [p.id, p]));
  return rows.map((r) => ({ ...r, profile: profileMap.get(r.user_id) ?? null }));
}

export async function updateComment(commentId: string, newBody: string): Promise<CommentRow> {
  const { data, error } = await supabase
    .from('comments')
    .update({ body: newBody.trim() })
    .eq('id', commentId)
    .select('id, post_id, user_id, body, created_at')
    .single();

  if (error) throw error;
  return data;
}

export async function updatePostCaption(postId: string, caption: string): Promise<{ id: string; caption: string | null }> {
  const { data, error } = await supabase
    .from('posts')
    .update({ caption: caption.trim() })
    .eq('id', postId)
    .select('id, caption')
    .single();

  if (error) throw error;
  return data;
}
