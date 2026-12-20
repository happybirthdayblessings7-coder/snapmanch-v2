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
  const author = post.profile;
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
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
        post.caption.slice(0, 480)
      )}&langpair=en|${lang}`;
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
    <article
      className={
        post.is_notice
          ? 'bg-amber-50/30 border-b border-amber-200 border-l-4 border-l-amber-500'
          : 'bg-white border-b border-slate-100'
      }
    >
      {post.is_notice && (
        <div className="flex items-center gap-1.5 bg-amber-100/80 px-4 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-900">
          <span>📢</span>
          <span>Official {t('notice')}</span>
        </div>
      )}
      <div className="flex items-center gap-3 px-4 py-2.5">
        <button
          onClick={() => author && onOpenProfile(author.id)}
          className="flex items-center gap-3 flex-1 min-w-0 text-left"
        >
          <Avatar
            name={author?.username ?? '?'}
            color={author?.avatar_color ?? 'from-teal-600 to-teal-800'}
            size="md"
            ring
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-teal-900 leading-tight truncate">
              {author?.display_name || author?.username || 'Unknown'}
            </p>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
              {post.visibility === 'family' && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 px-1.5 font-semibold shrink-0">
                  <Lock className="w-2.5 h-2.5" />
                  {t('family')}
                </span>
              )}
              {moodKey && (
                <span className="shrink-0">
                  {MOOD_EMOJI[moodKey]} {moodLabel(lang, moodKey)}
                </span>
              )}
              {post.sanstha && (
                <span className="truncate">
                  {post.sanstha.emoji} {post.sanstha.name} ·
                </span>
              )}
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
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="p-2 rounded-full hover:bg-slate-100 transition"
            aria-label="Post options"
          >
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
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          onClick={() => !deleting && setConfirming(false)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-2xl p-6 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-base font-bold text-teal-900">Delete this post?</h3>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed
            
