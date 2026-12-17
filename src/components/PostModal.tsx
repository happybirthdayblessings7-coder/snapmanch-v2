import { useEffect, useState } from 'react';
import { X, Heart, Loader2, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { attachCommentProfiles, type CommentRow } from '@/lib/posts';
import Avatar from '@/components/Avatar';
import type { Post, PostComment } from '@/lib/types';

interface PostModalProps {
  post: Post;
  currentUserId: string;
  onClose: () => void;
  onDeleted: (postId: string) => void;
}

export default function PostModal({ post, currentUserId, onClose, onDeleted }: PostModalProps) {
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('comments')
        .select('id, post_id, user_id, body, created_at')
        .eq('post_id', post.id)
        .order('created_at', { ascending: true });
      if (!cancelled && data) {
        setComments((await attachCommentProfiles(data as unknown as CommentRow[])) as unknown as PostComment[]);
      }
      if (!cancelled) setLoadingComments(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [post.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function handleDelete() {
    setDeleting(true);
    const { error } = await supabase.from('posts').delete().eq('id', post.id);
    setDeleting(false);
    if (!error) {
      onDeleted(post.id);
    } else {
      setConfirming(false);
    }
  }

  const likeCount = post.post_likes?.length ?? 0;
  const author = post.profile;
  const isOwner = post.user_id === currentUserId;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 sm:p-4" onClick={onClose}>
      <div
        className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100">
          <Avatar name={author?.username ?? '?'} color={author?.avatar_color ?? 'from-teal-600 to-teal-800'} size="sm" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-teal-900 truncate">
              {author?.display_name || author?.username || 'Unknown'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {post.sanstha ? `${post.sanstha.emoji} ${post.sanstha.name}` : new Date(post.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-100 transition" aria-label="Close">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {post.image_url ? (
            <img src={post.image_url} alt={post.caption ?? 'Post'} className="w-full max-h-[45vh] object-contain bg-slate-900" />
          ) : (
            <div className="relative px-5 py-8 bg-gradient-to-br from-white via-teal-50/40 to-amber-50/40">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-teal-600 via-emerald-500 to-amber-500" />
              <p className="text-lg font-bold text-teal-900 leading-relaxed whitespace-pre-wrap break-words">{post.caption}</p>
            </div>
          )}

          <div className="px-4 py-3">
            <p className="text-sm font-semibold text-teal-900 flex items-center gap-1.5">
              <Heart className="w-4 h-4 text-amber-600 fill-amber-600" />
              {likeCount} {likeCount === 1 ? 'like' : 'likes'}
            </p>
            {post.caption && post.image_url && (
              <p className="text-sm text-slate-700 mt-1.5 leading-relaxed whitespace-pre-wrap break-words">{post.caption}</p>
            )}
          </div>

          <div className="px-4 pb-4 border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">
              Comments ({comments.length})
            </p>
            {loadingComments ? (
              <div className="flex justify-center py-6">
                <Loader2 className="w-5 h-5 text-teal-600 animate-spin" />
              </div>
            ) : comments.length === 0 ? (
              <p className="text-sm text-slate-400 text-center py-6">No comments yet.</p>
            ) : (
              <div className="space-y-3">
                {comments.map((c) => (
                  <div key={c.id} className="flex gap-2.5">
                    <Avatar name={c.profile?.username ?? '?'} color={c.profile?.avatar_color ?? 'from-teal-600 to-teal-800'} size="sm" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm leading-relaxed">
                        <span className="font-semibold mr-1.5 text-teal-900">{c.profile?.username}</span>
                        {c.body}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {new Date(c.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {isOwner && (
          <div className="border-t border-slate-100 px-4 py-3">
            {!confirming ? (
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-semibold text-white transition hover:bg-red-700 active:scale-[0.98]"
              >
                <Trash2 className="w-4 h-4" />
                Delete Post
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-red-600 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {deleting ? 'Deleting…' : 'Yes, delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  disabled={deleting}
                  className="rounded-xl bg-slate-100 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
