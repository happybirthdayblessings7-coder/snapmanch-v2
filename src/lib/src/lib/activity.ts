import { supabase } from '@/lib/supabase';

export interface CommentRowBase {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  parent_id?: string | null;
  created_at: string;
}

export interface CommentNode extends CommentRowBase {
  parent_id: string | null;
  replies: CommentNode[];
}

export async function togglePostLike(
  postId: string,
  userId: string,
  currentlyLiked: boolean
): Promise<boolean> {
  if (!postId || !userId) throw new Error('Missing post or user');

  if (currentlyLiked) {
    const { error } = await supabase
      .from('post_likes')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', userId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase
    .from('post_likes')
    .insert({ post_id: postId, user_id: userId });
  if (error) throw error;
  return true;
}

export async function fetchPostComments(postId: string): Promise<CommentRowBase[]> {
  const { data, error } = await supabase
    .from('comments')
    .select('id, post_id, user_id, body, parent_id, created_at')
    .eq('post_id', postId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as CommentRowBase[];
}

export async function addCommentOrReply(params: {
  postId: string;
  userId: string;
  body: string;
  parentId?: string | null;
}): Promise<CommentRowBase> {
  const clean = params.body.trim();
  if (!clean) throw new Error('Comment cannot be empty');

  const { data, error } = await supabase
    .from('comments')
    .insert({
      post_id: params.postId,
      user_id: params.userId,
      body: clean,
      parent_id: params.parentId ?? null,
    })
    .select('id, post_id, user_id, body, parent_id, created_at')
    .single();

  if (error) throw error;
  return data as CommentRowBase;
}

export function buildCommentTree(rows: CommentRowBase[]): CommentNode[] {
  const map = new Map<string, CommentNode>();
  const roots: CommentNode[] = [];

  for (const r of rows) {
    map.set(r.id, { ...r, parent_id: r.parent_id ?? null, replies: [] });
  }
  for (const node of map.values()) {
    if (node.parent_id && map.has(node.parent_id)) {
      map.get(node.parent_id)!.replies.push(node);
    } else {
      roots.push(node);
    }
  }
  return roots;
}

export async function repostPost(params: {
  originalPostId: string;
  userId: string;
  caption?: string;
}) {
  const { data, error } = await supabase
    .from('posts')
    .insert({
      user_id: params.userId,
      repost_of: params.originalPostId,
      caption: params.caption?.trim() ?? '',
      visibility: 'public',
    })
    .select('id, repost_of')
    .single();

  if (error) throw error;
  return data;
}
