import { supabase } from '@/lib/supabase';

export type ReportReason = 'Spam' | 'Harassment' | 'Inappropriate' | 'Misleading' | 'Other';

export async function reportPost(postId: string, reason: string, details: string): Promise<void> {
  const { error } = await supabase.from('reports').insert({
    target_type: 'post',
    post_id: postId,
    reason,
    details: details.trim() || null,
  });
  if (error) throw error;
}
