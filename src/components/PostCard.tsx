import { useState, useRef, useEffect, useCallback } from 'react';
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  MoreHorizontal,
  Trash2,
  Loader2,
  Flag,
  Lock,
  CalendarClock,
  Clock,
  Languages,
  Repeat2,
  MapPin,
} from 'lucide-react';
import Avatar from '@/components/Avatar';
import ReportModal from '@/components/ReportModal';
import { useI18n, MOODS, moodLabel, MOOD_EMOJI, type Mood } from '@/lib/i18n';
import type { Post, PostComment } from '@/lib/types';

interface PostCardProps {
  post: Post;
  comments: PostComment[];
  likedByMe: boolean;
  currentUserId: string;
  onToggleLike: (postId: string, liked: boolean) => void;
  onAddComment: (postId: string, body: string) => Promise<void>;
  onOpenComments: (post: Post) => void;
  onShare: (post: Post) => Promise<void>;
  onDelete: (postId: string) => void;
  onOpenProfile: (userId: string) => void;
  formatTime: (iso: string) => string;
}

function getCountdown(iso: string, now: number) {
  const diff = new Date(iso).getTime() - now;
  if (diff <= 0) return null;
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `Unlocks in ${days}d ${hours % 24}h`;
  if (hours > 0) return `Unlocks in ${hours}h ${mins % 60}m`;
  return `Unlocks in ${Math.max(1, mins)}m`;
}

export default function PostCard({
  post,
  comments,
  likedByMe,
  currentUserId,
  onToggleLike,
  onAddComment,
  onOpenComments,
  onShare,
  onDelete,
  onOpenProfile,
  formatTime,
}: PostCardProps) {
  const [burst, setBurst] = useState(false);
  const [myComment, setMyComment] = useState('');
  const [sending, setSending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [translated, setTranslated] = useState<string | null>(null);
  const [translating, setTranslating] = useState(false);
  const { t, lang } = useI18n();
  const lastTap = useRef(0);
  const [now, setNow] = useState(Date.now());
  const locked = !!post.unlock_at && new Date(post.unlock_at).getTime() > now;
  const countdown = locked && post.unlock_at ? getCountdown(post.unlock_at, now) : null;

  useEffect(() => {
    if (!post.unlock_at && !post.scheduled_at) return;
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, [post.unlock_at, post.scheduled_at]);

  const likeCount = post.post_likes?.length ?? 0;
  const commentCount = comments.length || post.comments?.[0]?.count || 0;
  const author = post.profile ?? post.profiles ?? null;
  const isMine = post.user_id === currentUserId;
  const moodKey = MOODS.includes(post.mood as Mood) ? (post.mood as Mood) : null;
  const scheduled = !!post.scheduled_at && new Date(post.scheduled_at).getTime() > now;
  const unlockDateText = post.unlock_at
    ? new Date(post.unlock_at).toLocaleDateString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

  const handleImageTap = useCallback(() => {
    const ts = Date.now();
    if (ts - lastTap.current < 300) {
      if (!likedByMe) onToggleLike(post.id, false);
      setBurst(true);
      setTimeout(() => setBurst(false), 900);
      lastTap.current = 0;
    } else {
      lastTap.current = ts;
    }
  }, [likedByMe, onToggleLike, post.id]);

  async function toggleTranslate() {
    if (translated !== null) {
      setTranslated(null);
      return;
    }
    if (!post.caption) return;
    setTranslating(true);
    try {
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(post.caption.slice(0, 480))}&langpair=en|${lang}`;
      const res = await fetch(url);
      const data = await res.json();
      const text = data?.responseData?.translatedText;
      if (typeof text === 'string' && text && !/^MYMEMORY WARNING/i.test(text)) {
        setTranslated(text);
      } else {
        setTranslated(null);
        alert(t('translateFailed'));
      }
    } catch {
      setTranslated(null);
      alert(t('translateFailed'));
    } finally {
      setTranslating(false);
    }
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    const body = myComment.trim();
    if (!body || sending) return;
    setSending(true);
    await onAddComment(post.id, body);
    setMyComment('');
    setSending(false);
  }

  return (
    <article className={post.is_notice ? 'bg-amber-50/30 border-b border-amber-200 border-l-4 border-l-amber-500' : 'bg-white border-b border-slate-100'}>
      {post.is_notice && (
        <div className="flex items-center gap-1.5 bg-amber-100/80 px-4 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-900">
          <span>📢</span>
          <span>Official {t('notice')}</span>
        </div>
      )}

      {post.repost_of && (
        <div className="flex items-center gap-1.5 px-4 pt-2 text-[11px] font-semibold text-teal-800">
          <Repeat2 className="w-3.5 h-3.5 text-teal-700" />
          <span>Reposted</span>
        </div>
      )}

      <div className="flex items-center gap-3 px-4 py-2.5">
        <button onClick={() => author && onOpenProfile(author.id)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
          <Avatar name={author?.username ?? '?'} color={author?.avatar_color ?? 'from-teal-600 to-teal-800'} size="md" ring />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-teal-900 leading-tight truncate notranslate">{author?.display_name || author?.username || 'Unknown'}</p>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
              {post.visibility === 'family' && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 px-1.5 font-semibold shrink-0">
                  <Lock className="w-2.5 h-2.5" />
                  {t('family')}
                </span>
              )}
              {moodKey && <span className="shrink-0">{MOOD_EMOJI[moodKey]} {moodLabel(lang, moodKey)}</span>}
              {post.place_name && (
                <span className="inline-flex items-center gap-0.5 text-teal-700 truncate">
                  <MapPin className="w-2.5 h-2.5 shrink-0" />
                  {post.place_name}
                </span>
              )}
              {post.sanstha && <span className="truncate">{post.sanstha.emoji} {post.sanstha.name} ·</span>}
              {scheduled && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-teal-50 border border-teal-200 text-teal-700 px-1.5 font-semibold shrink-0">
                  <Clock className="w-2.5 h-2.5" />
                  {t('scheduled')}
                </span>
              )}
              <span className="shrink-0">{formatTime(post.created_at)}</span>
            </div>
          </div>
        </button>
        <div className="relative">
          <button onClick={() => setMenuOpen((v) => !v)} className="p-2 rounded-full hover:bg-slate-100 transition" aria-label="Post options">
            <MoreHorizontal className="w-5 h-5 text-slate-500" />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-full z-50 mt-1 w-44 rounded-xl bg-white border border-slate-200 shadow-lg py-1 animate-fade-in">
                {isMine ? (
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setConfirming(true);
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete Post
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setReporting(true);
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                  >
                    <Flag className="w-4 h-4" />
                    Report post
                  </button>
                )}
              </div>
            </>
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

      {confirming && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4" onClick={() => !deleting && setConfirming(false)}>
          <div className="bg-white w-full max-w-sm rounded-2xl p-6 animate-fade-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-base font-bold text-teal-900">Delete this post?</h3>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">This post, along with its likes and comments, will be gone for good.</p>
            <div className="flex gap-2 mt-5">
              <button
                onClick={async () => {
                  setDeleting(true);
                  try {
                    await onDelete(post.id);
                  } finally {
                    setDeleting(false);
                    setConfirming(false);
                  }
                }}
                disabled={deleting}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
              <button
                onClick={() => setConfirming(false)}
                disabled={deleting}
                className="rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {post.image_url ? (
        <div className="relative select-none" onClick={handleImageTap}>
          <img
            src={post.image_url}
            alt={post.caption ?? 'Post'}
            className={`w-full aspect-[4/5] object-cover bg-slate-100 transition duration-500 ${locked ? 'blur-xl scale-110' : ''}`}
            loading="lazy"
            draggable={false}
          />
          {locked && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/30 px-4 text-center">
              <div className="flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-bold text-teal-900 shadow">
                <CalendarClock className="w-4 h-4 text-amber-600" />
                {countdown || `${t('unlocksOn')} ${unlockDateText}`}
              </div>
              {countdown && (
                <span className="rounded-full bg-black/50 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                  {t('unlocksOn')} {unlockDateText}
                </span>
              )}
            </div>
          )}
          {burst && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <Heart className="w-24 h-24 text-white fill-white drop-shadow-lg animate-like-burst" />
            </div>
          )}
        </div>
      ) : (
        <div className="relative px-5 py-8 select-none bg-gradient-to-br from-white via-teal-50/40 to-amber-50/40" onClick={handleImageTap}>
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-teal-600 via-emerald-500 to-amber-500" />
          {locked ? (
            <div className="flex flex-col items-center gap-1.5 py-6 text-center">
              <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
                <Lock className="w-6 h-6 text-amber-600" />
              </div>
              <p className="text-sm font-bold text-teal-900">{t('lockedPost')}</p>
              {countdown && <span className="rounded-full bg-amber-100 px-3 py-0.5 text-xs font-bold text-amber-900">{countdown}</span>}
              <p className="text-[11px] text-amber-700">{t('unlocksOn')} {unlockDateText}</p>
            </div>
          ) : (
            <p className="text-xl font-bold text-teal-900 leading-relaxed whitespace-pre-wrap break-words">{post.caption}</p>
          )}
          {burst && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <Heart className="w-24 h-24 text-amber-600 fill-amber-600 opacity-90 animate-like-burst" />
            </div>
          )}
        </div>
      )}

      <div className="px-4 pt-3 pb-4">
        <div className="flex items-center gap-4">
          <button onClick={() => onToggleLike(post.id, likedByMe)} className="active:scale-90 transition" aria-label={likedByMe ? 'Unlike' : 'Like'}>
            <Heart className={`w-6 h-6 transition ${likedByMe ? 'text-amber-600 fill-amber-600' : 'text-teal-900'}`} />
          </button>
          <button onClick={() => onOpenComments(post)} className="active:scale-90 transition" aria-label="Comment">
            <MessageCircle className="w-6 h-6 text-teal-900 -scale-x-100" />
          </button>
          <button onClick={() => onShare(post)} className="active:scale-90 transition" aria-label="Share">
            <Send className="w-6 h-6 text-teal-900 -rotate-12" />
          </button>
          <div className="flex-1" />
          <Bookmark className="w-6 h-6 text-teal-900" />
        </div>

        <p className="text-sm font-semibold text-teal-900 mt-2.5">{likeCount} {likeCount === 1 ? 'like' : 'likes'}</p>

        {post.caption && !locked && (
          <p className="text-sm text-slate-700 mt-1 leading-relaxed">
            <button onClick={() => author && onOpenProfile(author.id)} className="font-semibold mr-1.5 text-teal-900 hover:underline notranslate">
              {author?.username}
            </button>
            {translated ?? post.caption}
          </p>
        )}

        {post.caption && !locked && post.caption.length > 12 && (
          <button
            onClick={toggleTranslate}
            disabled={translating}
            className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 transition disabled:opacity-60"
          >
            {translating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Languages className="w-3.5 h-3.5" />}
            {translated !== null ? t('translated') : t('translate')}
          </button>
        )}

        {commentCount > 0 && (
          <button onClick={() => onOpenComments(post)} className="text-sm text-slate-400 mt-1.5 hover:text-teal-700 transition">
            View {commentCount === 1 ? '1 comment' : `all ${commentCount} comments`}
          </button>
        )}

        {comments.length > 0 && (
          <div className="mt-2 space-y-1">
            {comments.slice(0, 2).map((c) => (
              <p key={c.id} className="text-sm text-slate-700 leading-relaxed">
                <button onClick={() => c.profile && onOpenProfile(c.profile.id)} className="font-semibold mr-1.5 text-teal-900 hover:underline notranslate">
                  {c.profile?.username}
                </button>
                {c.body}
              </p>
            ))}
          </div>
        )}

        <form onSubmit={submitComment} className="flex items-center gap-2 mt-3">
          <input
            type="text"
            placeholder="Add a comment..."
            value={myComment}
            onChange={(e) => setMyComment(e.target.value)}
            className="flex-1 text-sm bg-transparent border-0 outline-none placeholder:text-slate-400 py-1"
          />
          {myComment.trim() && (
            <button type="submit" disabled={sending} className="text-sm font-semibold text-amber-600 disabled:opacity-50">
              Post
            </button>
          )}
        </form>
      </div>
    </article>
  );
}
