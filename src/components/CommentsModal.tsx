import { useState, type FormEvent } from 'react';
import { X, Loader2 } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { updateComment } from '@/lib/posts';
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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editedBodies, setEditedBodies] = useState<Record<string, string>>({});

  async function submit(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text || sending) return;
    setSending(true);
    await onAdd(post.id, text);
    setBody('');
    setSending(false);
  }

  function startEdit(comment: PostComment) {
    setEditingId(comment.id);
    setEditingBody(editedBodies[comment.id] ?? comment.body);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingBody('');
  }

  async function saveEdit(commentId: string) {
    const trimmed = editingBody.trim();
    if (!trimmed || savingEdit) return;
    setSavingEdit(true);
    try {
      const updated = await updateComment(commentId, trimmed);
      setEditedBodies((prev) => ({ ...prev, [commentId]: updated.body }));
      setEditingId(null);
      setEditingBody('');
    } finally {
      setSavingEdit(false);
    }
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
          {comments.map((c) => {
            const isEditing = editingId === c.id;
            const displayBody = editedBodies[c.id] ?? c.body;
            return (
              <div key={c.id} className="flex gap-3">
                <button onClick={() => c.profile && onOpenProfile(c.profile.id)}>
                  <Avatar name={c.profile?.username ?? '?'} color={c.profile?.avatar_color ?? 'from-teal-600 to-teal-800'} size="sm" />
                </button>
                <div className="flex-1 min-w-0">
                  {isEditing ? (
                    <div className="flex flex-col gap-1.5">
                      <input
                        type="text"
                        value={editingBody}
                        onChange={(e) => setEditingBody(e.target.value)}
                        maxLength={300}
                        autoFocus
                        className="w-full rounded-lg bg-slate-100 px-3 py-1.5 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-teal-200 transition"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(c.id)}
                          disabled={!editingBody.trim() || savingEdit}
                          className="text-[11px] font-semibold bg-teal-700 text-white px-2.5 py-1 rounded-md hover:bg-teal-800 disabled:opacity-50 flex items-center gap-1"
                        >
                          {savingEdit && <Loader2 className="w-3 h-3 animate-spin" />}
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={cancelEdit}
                          disabled={savingEdit}
                          className="text-[11px] font-semibold bg-slate-200 text-slate-700 px-2.5 py-1 rounded-md hover:bg-slate-300 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm leading-relaxed break-words">
                        <button
                          onClick={() => c.profile && onOpenProfile(c.profile.id)}
                          className="font-semibold mr-1.5 text-teal-900 hover:underline"
                        >
                          {c.profile?.username}
                        </button>
                        {displayBody}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{formatTime(c.created_at)}</p>
                    </>
                  )}
                </div>
                {c.user_id === currentUserId && !isEditing && (
                  <div className="flex items-center gap-2.5 self-start shrink-0">
                    <button
                      onClick={() => startEdit(c)}
                      className="text-[11px] text-slate-400 hover:text-teal-700 transition"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => onDelete(c.id)}
                      className="text-[11px] text-slate-400 hover:text-amber-700 transition"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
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
