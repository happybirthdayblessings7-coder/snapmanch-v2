import { useState, type FormEvent } from 'react';
import { X, Loader2 } from 'lucide-react';
import Avatar from '@/components/Avatar';
import type { Post, PostComment } from '@/lib/types';

interface CommentsModalProps {
  post: Post;
  comments: PostComment[];
  currentUserId: string;
  onClose: () => void;
  onAdd: (postId: string, body: string) => Promise<void>;
  onDelete: (commentId: string) => void;
  onOpenProfile: (userId: string) => void;
  formatTime: (iso: string) => string;
}

export default function CommentsModal({
  post,
  comments,
  currentUserId,
  onClose,
  onAdd,
  onDelete,
  onOpenProfile,
  formatTime,
}: CommentsModalProps) {
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    await onAdd(post.id, text);
    setBody('');
    setSending(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl max-h-[80vh] flex flex-col animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-bold text-teal-900">Comments</h2>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-100 transition">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {comments.length === 0 && (
            <p className="text-sm text-slate-400 text-center py-8">No comments yet. Start the conversation.</p>
          )}
          {comments.map((c) => (
            <div key={c.id} className="flex gap-3">
              <button onClick={() => c.profile && onOpenProfile(c.profile.id)}>
                <Avatar name={c.profile?.username ?? '?'} color={c.profile?.avatar_color ?? 'from-teal-600 to-teal-800'} size="sm" />
              </button>
              <div className="flex-1 min-w-0">
                <p className="text-sm leading-relaxed">
                  <button
                    onClick={() => c.profile && onOpenProfile(c.profile.id)}
                    className="font-semibold mr-1.5 text-teal-900 hover:underline"
                  >
                    {c.profile?.username}
                  </button>
                  {c.body}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">{formatTime(c.created_at)}</p>
              </div>
              {c.user_id === currentUserId && (
                <button onClick={() => onDelete(c.id)} className="text-[11px] text-slate-400 hover:text-amber-700 transition self-start">
                  Delete
                </button>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={submit} className="flex items-center gap-2 border-t border-slate-100 px-4 py-3">
          <input
            type="text"
            placeholder="Add a comment..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="flex-1 rounded-full bg-slate-100 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-teal-200 transition"
          />
          <button
            type="submit"
            disabled={sending || !body.trim()}
            className="text-sm font-semibold text-amber-600 disabled:opacity-40 flex items-center gap-1"
          >
            {sending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Post
          </button>
        </form>
      </div>
    </div>
  );
}
