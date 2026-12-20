import { useEffect, useState, type FormEvent } from 'react';
import { X, Heart, Loader2, Trash2, Bookmark, Link2, Send, MessageCircle, Check, Pencil } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { attachCommentProfiles, updateComment, updatePostCaption, type CommentRow } from '@/lib/posts';
import { recordPostShare } from '@/lib/notifications';
import { useI18n } from '@/lib/i18n';
import Avatar from '@/components/Avatar';
import type { Post, PostComment } from '@/lib/types';

interface PostModalProps {
  post: Post;
  currentUserId: string;
  saved: boolean;
  onToggleSave: (postId: string, saved: boolean) => void;
  onClose: () => void;
  onDeleted: (postId: string) => void;
  onUpdated?: (postId: string, caption: string) => void;
}

export default function PostModal({
  post,
  currentUserId,
  saved,
  onToggleSave,
  onClose,
  onDeleted,
  onUpdated,
}: PostModalProps) {
  const { t } = useI18n();
  const [comments, setComments] = useState<PostComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(true);
  const [newComment, setNewComment] = useState('');
  const [postingComment, setPostingComment] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [postCaption, setPostCaption] = useState(post.caption ?? '');
  const [editingPost, setEditingPost] = useState(false);
  const [draftCaption, setDraftCaption] = useState(post.caption ?? '');
  const [savingCaption, setSavingCaption] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setPostCaption(post.caption ?? '');
    setDraftCaption(post.caption ?? '');
    setEditingPost(false);
  }, [post.id, post.caption]);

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

  async function handleAddComment(e: FormEvent) {
    e.preventDefault();
    const body = newComment.trim();
    if (!body || postingComment) return;
    setPostingComment(true);
    try {
      const { data, error } = await supabase
        .from('comments')
        .insert({ post_id: post.id, user_id: currentUserId, body })
        .select('id, post_id, user_id, body, created_at')
        .single();
      if (!error && data) {
        const [withProfile] = (await attachCommentProfiles([
          data as unknown as CommentRow,
        ])) as unknown as PostComment[];
        setComments((prev) => [...prev, withProfile]);
        setNewComment('');
      }
    } finally {
      setPostingComment(false);
    }
  }

  function startEditComment(comment: PostComment) {
    setEditingCommentId(comment.id);
    setEditingBody(comment.body);
  }

  function cancelEditComment() {
    setEditingCommentId(null);
    setEditingBody('');
  }

  async function handleSaveEditComment(commentId: string) {
    const trimmed = editingBody.trim();
    if (!trimmed || savingEdit) return;
    setSavingEdit(true);
    try {
      const updated = await updateComment(commentId, trimmed);
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, body: updated.body } : c))
      );
      setEditingCommentId(null);
      setEditingBody('');
    } finally {
      setSavingEdit(false);
    }
  }

  function startEditPost() {
    setDraftCaption(postCaption);
    setEditingPost(true);
    setConfirming(false);
  }

  function cancelEditPost() {
    setEditingPost(false);
    setDraftCaption(postCaption);
  }

  async function handleSavePostCaption() {
    const trimmed = draftCaption.trim();
    if (!trimmed || savingCaption) return;
    setSavingCaption(true);
    try {
      const updated = await updatePostCaption(post.id, trimmed);
      const nextCaption = updated.caption ?? trimmed;
      setPostCaption(nextCaption);
      setEditingPost(false);
      onUpdated?.(post.id, nextCaption);
    } finally {
      setSavingCaption(false);
    }
  }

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

  async function copyLink() {
    const url = `${window.location.origin}/?post=${post.id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard unavailable
    }
  }

  function sharePost() {
    const url = `${window.location.origin}/?post=${post.id}`;
    const message = postCaption ? `${postCaption.slice(0, 120)} — ${url}` : url;
    void recordPostShare(post.id);
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  }

  const likeCount = post.post_likes?.length ?? 0;
  const commentCount = comments.length || post.comments?.[0]?.count || 0;
  const author = post.profile;
  const isOwner = post.user_id === currentUserId;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-lg rounded-t-2xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden animate-slide-up shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-slate-100">
          <Avatar
            name={author?.username ?? '?'}
            color={author?.avatar_color ?? 'from-teal-600 to-teal-800'}
            size="sm"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-teal-900 truncate">
              {author?.display_name || author?.username || 'Unknown'}
            </p>
            <p className="text-[11px] text-slate-400 truncate">
              {post.sanstha
                ? `${post.sanstha.emoji} ${post.sanstha.name}`
                : new Date(post.created_at).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 transition"
            aria-label="Close"
          >
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">
          {post.image_url ? (
            <div className="bg-slate-50 flex items-center justify-center p-2">
              <img
                src={post.image_url}
                alt={postCaption || 'Post'}
                className="w-full max-h-[45vh] object-contain rounded-xl"
              />
            </div>
          ) : (
            <div className="relative px-5 py-8 bg-gradient-to-br from-white via-teal-50/40 to-amber-50/40">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-teal-600 via-emerald-500 to-amber-500" />
              <p className="text-lg font-bold text-teal-900 leading-relaxed whitespace-pre-wrap break-words">
                {postCaption}
              </p>
            </div>
          )}

          {/* Counts & Actions */}
          <div className="px-4 py-3">
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span className="flex items-center gap-1 font-medium">
                <Heart className="w-3.5 h-3.5 text-amber-600 fill-amber-600" />
                {likeCount} {likeCount === 1 ? 'like' : 'likes'}
              </span>
              <span className="flex items-center gap-1 font-medium">
                <MessageCircle className="w-3.5 h-3.5" />
                {commentCount} {commentCount === 1 ? 'comment' : 'comments'}
              </span>
              <div className="flex-1" />
              {copied && (
                <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                  Link copied!
                </span>
              )}
              <button
                onClick={() => onToggleSave(post.id, saved)}
                aria-label={saved ? 'Remove bookmark' : 'Save post'}
                className={`p-1.5 rounded-full transition active:scale-90 ${
                  saved ? 'text-amber-600' : 'text-slate-400 hover:text-teal-800'
                }`}
              >
                <Bookmark className={`w-5 h-5 ${saved ? 'fill-amber-600' : ''}`} />
              </button>
              <button
                onClick={copyLink}
                aria-label="Copy link"
                className="p-1.5 rounded-full text-slate-400 hover:text-teal-800 transition active:scale-90"
              >
                {copied ? <Check className="w-5 h-5 text-emerald-600" /> : <Link2 className="w-5 h-5" />}
              </button>
              <button
                onClick={sharePost}
                aria-label="Share"
                className="p-1.5 rounded-full text-slate-400 hover:text-teal-800 transition active:scale-90"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>

            {editingPost ? (
              <div className="mt-2.5 space-y-2">
                <textarea
                  value={draftCaption}
                  onChange={(e) => setDraftCaption(e.target.value)}
                  rows={3}
                  maxLength={1000}
                  autoFocus
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 outline-none focus:bg-white focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition resize-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSavePostCaption}
                    disabled={!draftCaption.trim() || savingCaption}
                    className="flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 transition disabled:opacity-50"
                  >
                    {savingCaption && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={cancelEditPost}
                    disabled={savingCaption}
                    className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-300 transition disabled:opacity-50"
                  >
                    {t('cancel')}
                  </button>
                </div>
              </div>
            ) : (
              postCaption &&
              post.image_url && (
                <p className="text-sm text-slate-700 mt-1.5 leading-relaxed whitespace-pre-wrap break-words">
                  {postCaption}
                </p>
              )
            )}
          </div>

          {/* Comments List */}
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
                {comments.map((c) => {
                  const isCommentOwner = c.user_id === currentUserId;
                  const isEditing = editingCommentId === c.id;
                  return (
                    <div key={c.id} className="flex gap-2.5">
                      <Avatar
                        name={c.profile?.username ?? '?'}
                        color={c.profile?.avatar_color ?? 'from-teal-600 to-teal-800'}
                        size="sm"
                      />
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
                                onClick={() => handleSaveEditComment(c.id)}
                                disabled={!editingBody.trim() || savingEdit}
                                className="flex items-center gap-1 rounded-md bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-800 transition disabled:opacity-50"
                              >
                                {savingEdit && <Loader2 className="w-3 h-3 animate-spin" />}
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={cancelEditComment}
                                disabled={savingEdit}
                                className="rounded-md bg-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-300 transition disabled:opacity-50"
                              >
                                {t('cancel')}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-start gap-2">
                              <p className="text-sm leading-relaxed flex-1 min-w-0 break-words">
                                <span className="font-semibold mr-1.5 text-teal-900">
                                  {c.profile?.username}
                                </span>
                                {c.body}
                              </p>
                              {isCommentOwner && (
                                <button
                                  type="button"
                                  onClick={() => startEditComment(c)}
                                  aria-label="Edit comment"
                                  className="p-1 rounded-full text-slate-400 hover:text-teal-700 hover:bg-slate-100 transition shrink-0"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              {new Date(c.created_at).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Add Comment Input */}
        <form
          onSubmit={handleAddComment}
          className="border-t border-slate-100 px-3 py-2.5 flex items-center gap-2 bg-white"
        >
          <input
            type="text"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Write a comment..."
            maxLength={300}
            className="flex-1 rounded-full bg-slate-100 px-4 py-2 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-teal-200 transition"
          />
          <button
            type="submit"
            disabled={!newComment.trim() || postingComment}
            aria-label="Send comment"
            className="p-2 rounded-full bg-teal-700 text-white hover:bg-teal-800 transition disabled:opacity-40"
          >
            {postingComment ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </form>

        {/* Owner Actions Bar */}
        {isOwner && (
          <div className="border-t border-slate-100 px-4 py-2 bg-slate-50/60">
            {!confirming ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={startEditPost}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-50 transition"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Post
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 transition"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Post
                </button>
              </div>
            ) : (
              <div className="flex gap-2 items-center">
                <span className="text-xs text-slate-500 flex-1">Delete this post?</span>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-1 text-xs font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {deleting ? 'Deleting…' : 'Yes, delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  disabled={deleting}
                  className="rounded-lg bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-300 transition disabled:opacity-60"
                >
                  {t('cancel')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
