import { useState, useEffect, useCallback, type FormEvent } from 'react';
import {
  X, Heart, MessageCircle, Trash2, Send, Bookmark, Share2, Lock,
  MoreHorizontal, Flag, Ban, VolumeX, Repeat2,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useI18n } from '@/lib/i18n';
import { useBlockedUsers } from '@/lib/ids';
import Avatar from '@/components/Avatar';
import ReportModal from '@/components/ReportModal';
import CommentThread from '@/components/CommentThread';
import type { Post, Profile } from '@/lib/types';

interface PostModalProps {
  post: Post;
  currentUserId: string;
  saved?: boolean;
  onToggleSave?: (postId: string, saved: boolean) => void;
  onClose: () => void;
  onDeleted: (postId: string) => void;
  onReposted?: () => void;
  onToast?: (msg: string) => void;
}

type CommentProfile = Pick<
  Profile,
  'id' | 'username' | 'display_name' | 'avatar_color' | 'avatar_url'
>;

interface CommentRowBase {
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
  profiles?: CommentProfile | null;
}

function buildCommentTree(
  rows: CommentRowBase[],
  pmap: Map<string, CommentProfile>
): CommentNode[] {
  const map = new Map<string, CommentNode>();
  const roots: CommentNode[] = [];

  for (const r of rows) {
    map.set(r.id, {
      ...r,
      parent_id: r.parent_id ?? null,
      replies: [],
      profiles: pmap.get(r.user_id) ?? null,
    });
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

export default function PostModal({
  post,
  currentUserId,
  saved = false,
  onToggleSave,
  onClose,
  onDeleted,
  onReposted,
  onToast,
}: PostModalProps) {
  const { t } = useI18n();
  const { blocked, muted, block, unblock, mute, unmute } = useBlockedUsers();
  const notify = useCallback((msg: string) => onToast?.(msg), [onToast]);

  const [liked, setLiked] = useState(
    post.post_likes?.some((l) => l.user_id === currentUserId) ?? false
  );
  const [likeCount, setLikeCount] = useState(post.post_likes?.length ?? 0);
  const [liking, setLiking] = useState(false);
  const [repostCount, setRepostCount] = useState(post.repost_count ?? 0);
  const [reposting, setReposting] = useState(false);
  const [comments, setComments] = useState<CommentNode[]>([]);
  const [totalCommentCount, setTotalCommentCount] = useState(
    post.comments?.[0]?.count ?? 0
  );
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reporting, setReporting] = useState(false);

  const isLocked = !!post.unlock_at && new Date(post.unlock_at).getTime() > Date.now();
  const isBlocked = blocked.has(post.user_id);
  const isMuted = muted.has(post.user_id);

  const loadComments = useCallback(async () => {
    try {
      const { data: rows, error } = await supabase
        .from('comments')
        .select('id, post_id, user_id, body, parent_id, created_at')
        .eq('post_id', post.id)
        .order('created_at', { ascending: true });

      if (error) throw error;

      const safeRows = (rows ?? []) as CommentRowBase[];
      setTotalCommentCount(safeRows.length);

      if (!safeRows.length) {
        setComments([]);
        return;
      }

      const uids = [...new Set(safeRows.map((r) => r.user_id))];
      const { data: profs } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_color, avatar_url')
        .in('id', uids);

      const pmap = new Map<string, CommentProfile>(
        (profs ?? []).map((p) => [p.id, p as CommentProfile])
      );

      setComments(buildCommentTree(safeRows, pmap));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not load comments');
    }
  }, [post.id, notify]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  async function toggleLike() {
    if (isLocked || liking) return;
    if (!currentUserId) {
      notify('Please sign in to like posts');
      return;
    }

    const prevLiked = liked;
    const prevCount = likeCount;
    setLiking(true);
    setLiked(!prevLiked);
    setLikeCount(prevLiked ? Math.max(0, prevCount - 1) : prevCount + 1);

    try {
      if (prevLiked) {
        const { error } = await supabase
          .from('post_likes')
          .delete()
          .eq('post_id', post.id)
          .eq('user_id', currentUserId);
        if (error) throw error;
        setLiked(false);
      } else {
        const { error } = await supabase
          .from('post_likes')
          .insert({ post_id: post.id, user_id: currentUserId });
        if (error) throw error;
        setLiked(true);
      }
    } catch (err) {
      setLiked(prevLiked);
      setLikeCount(prevCount);
      notify(err instanceof Error ? err.message : 'Could not update like');
    } finally {
      setLiking(false);
    }
  }

  async function handleRepost() {
    if (isLocked || reposting) return;
    if (!currentUserId) {
      notify('Please sign in to repost');
      return;
    }

    setReposting(true);
    const sourceId = post.repost_of || post.id;

    try {
      const { error } = await supabase.from('posts').insert({
        user_id: currentUserId,
        repost_of: sourceId,
        caption: post.caption ?? '',
        image_url: post.image_url ?? null,
        visibility: post.visibility ?? 'public',
      });
      if (error) throw error;

      setRepostCount((c) => c + 1);
      onReposted?.();
      notify('Reposted to your profile');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not repost');
    } finally {
      setReposting(false);
    }
  }

  async function handleComment(e: FormEvent) {
    e.preventDefault();
    if (isLocked || sending) return;
    if (!currentUserId) {
      notify('Please sign in to comment');
      return;
    }

    const content = text.trim();
    if (!content) return;

    setSending(true);
    try {
      const { error } = await supabase.from('comments').insert({
        post_id: post.id,
        user_id: currentUserId,
        body: content,
        parent_id: null,
      });
      if (error) throw error;

      setText('');
      await loadComments();
      notify('Comment added');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not post comment');
    } finally {
      setSending(false);
    }
  }

  async function handleDelete() {
    const { error } = await supabase.from('posts').delete().eq('id', post.id);
    if (error) {
      notify(error.message || 'Could not delete post');
      return;
    }
    onDeleted(post.id);
  }

  function handleShare() {
    const url = `${window.location.origin}/?post=${post.id}`;
    if (navigator.share) void navigator.share({ title: 'SnapManch', url });
    else {
      void navigator.clipboard?.writeText(url);
      notify('Link copied');
    }
  }

  const author = post.profiles;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-4xl max-h-[90vh] rounded-2xl overflow-hidden flex flex-col md:flex-row shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative md:w-[55%] bg-slate-950 flex items-center justify-center min-h-[240px] max-h-[45vh] md:max-h-[90vh]">
          {post.image_url ? (
            <img
              src={post.image_url}
              alt={post.caption ?? 'Post'}
              className={`w-full h-full object-contain ${isLocked ? 'blur-2xl scale-110' : ''}`}
            />
          ) : (
            <div className="p-8 text-center">
              <p
                className={`text-white text-lg leading-relaxed whitespace-pre-line ${
                  isLocked ? 'blur-md select-none' : ''
                }`}
              >
                {post.caption}
              </p>
            </div>
          )}
          {isLocked && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/45 text-white p-6 text-center">
              <Lock className="w-8 h-8 mb-2 text-amber-300" />
              <p className="font-bold text-sm">{t('lockedPost')}</p>
              {post.unlock_at && (
                <p className="text-xs text-amber-200 mt-1">
                  {t('unlocksOn')}{' '}
                  {new Date(post.unlock_at).toLocaleDateString(undefined, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5 min-w-0">
              <Avatar
                name={author?.username ?? '?'}
                color={author?.avatar_color ?? 'from-teal-600 to-teal-800'}
                size="sm"
                imgUrl={author?.avatar_url}
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-teal-900 truncate notranslate">
                  {author?.display_name || author?.username || 'Member'}
                </p>
                {(post.place_name || post.sansthas?.name) && (
                  <p className="text-[11px] text-teal-700 truncate">
                    {post.place_name || post.sansthas?.name}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 relative">
              {post.user_id === currentUserId ? (
                <button
                  onClick={() => void handleDelete()}
                  aria-label={t('deletePost')}
                  className="p-2 rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button
                    onClick={() => setMenuOpen((v) => !v)}
                    aria-label="More options"
                    className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                  {menuOpen && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                      <div className="absolute right-0 top-full z-50 mt-1 w-44 rounded-xl bg-white border border-slate-200 shadow-lg py-1">
                        <button
                          onClick={() => {
                            setMenuOpen(false);
                            setReporting(true);
                          }}
                          className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Flag className="w-3.5 h-3.5" /> {t('report')}
                        </button>
                        <button
                          onClick={() => {
                            setMenuOpen(false);
                            if (isMuted) unmute(post.user_id);
                            else mute(post.user_id);
                          }}
                          className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <VolumeX className="w-3.5 h-3.5" />
                          {isMuted ? t('unmuteUser') : t('muteUser')}
                        </button>
                        <button
                          onClick={() => {
                            setMenuOpen(false);
                            if (isBlocked) unblock(post.user_id);
                            else block(post.user_id);
                          }}
                          className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          {isBlocked ? t('unblockUser') : t('blockUser')}
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}
              <button
                onClick={onClose}
                aria-label={t('close')}
                className="p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
            {post.caption && (
              <p className={`text-sm text-slate-700 leading-relaxed ${isLocked ? 'blur-sm select-none' : ''}`}>
                <span className="font-semibold text-teal-900 mr-1.5 notranslate">
                  {author?.username}
                </span>
                {post.caption}
              </p>
            )}
            {comments.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">{t('noComments')}</p>
            ) : (
              <CommentThread
                postId={post.id}
                currentUserId={currentUserId}
                nodes={comments}
                onCreated={loadComments}
                onToast={notify}
              />
            )}
          </div>

          <div className="border-t border-slate-100 px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void toggleLike()}
                disabled={isLocked || liking}
                className="flex items-center gap-1.5 text-sm font-semibold text-slate-700 disabled:opacity-40"
              >
                <Heart className={`w-5 h-5 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
                <span>{likeCount}</span>
              </button>
              <span className="flex items-center gap-1 text-sm text-slate-500">
                <MessageCircle className="w-5 h-5" />
                <span>{totalCommentCount}</span>
              </span>
              <button
                type="button"
                onClick={() => void handleRepost()}
                disabled={isLocked || reposting}
                className="flex items-center gap-1 text-sm font-semibold text-teal-800 hover:text-teal-600 disabled:opacity-40"
                title="Repost"
              >
                <Repeat2 className="w-5 h-5" />
                <span>{repostCount}</span>
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleShare}
                aria-label={t('share')}
                className="p-1.5 text-slate-500 hover:text-teal-700"
              >
                <Share2 className="w-4 h-4" />
              </button>
              {onToggleSave && (
                <button
                  type="button"
                  onClick={() => onToggleSave(post.id, saved)}
                  aria-label={saved ? t('unsave') : t('save')}
                  className="p-1.5 text-slate-500 hover:text-teal-700"
                >
                  <Bookmark className={`w-4 h-4 ${saved ? 'fill-amber-500 text-amber-500' : ''}`} />
                </button>
              )}
            </div>
          </div>

          {!isLocked && (
            <form onSubmit={(e) => void handleComment(e)} className="border-t border-slate-100 px-3 py-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={t('addComment')}
                  maxLength={300}
                  className="flex-1 text-sm bg-slate-50 rounded-full px-4 py-2 outline-none focus:bg-slate-100 transition"
                />
                <button
                  type="submit"
                  disabled={!text.trim() || sending}
                  className="p-2 rounded-full bg-teal-700 text-white disabled:opacity-40 hover:bg-teal-800 transition"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {reporting && (
        <ReportModal
          title="this post"
          onSubmit={async (reason, details) => {
            const { reportPost } = await import('@/lib/reports');
            await reportPost(post.id, reason, details);
          }}
          onClose={() => setReporting(false)}
          onDone={() => setReporting(false)}
        />
      )}
    </div>
  );
}
