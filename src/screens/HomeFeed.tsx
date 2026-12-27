import { useState, useEffect, useCallback } from 'react';
import { Loader2, Search, X, UserX, Camera } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { attachPostRelations, attachCommentProfiles } from '@/lib/posts';
import { useAuth } from '@/context/AuthContext';
import { useI18n, MOODS, moodLabel, MOOD_EMOJI } from '@/lib/i18n';
import { searchPublicSansthas, createSansthaWithPrivacy } from '@/lib/groups';
import { hiddenPostIds } from '@/lib/reports';
import SansthaBar from '@/components/SansthaBar';
import SansthaMembersPanel from '@/components/SansthaMembersPanel';
import StoriesBar from '@/components/StoriesBar';
import PostCard from '@/components/PostCard';
import CommentsModal from '@/components/CommentsModal';
import Avatar from '@/components/Avatar';
import type { Post, PostComment, Sanstha, PostAuthor } from '@/lib/types';
import type { PostRow, CommentRow } from '@/lib/posts';

interface HomeFeedProps {
  sansthas: Sanstha[];
  reloadKey: number;
  onSansthaCreated: () => void;
  onOpenProfile: (userId: string) => void;
  onToast: (msg: string) => void;
  onCreateClick: () => void;
}

export default function HomeFeed({
  sansthas,
  reloadKey,
  onSansthaCreated,
  onOpenProfile,
  onToast,
  onCreateClick,
}: HomeFeedProps) {
  const { session, profile } = useAuth();
  const { t, lang } = useI18n();
  const [filterId, setFilterId] = useState<string | null>(null);
  const [activeSanstha, setActiveSanstha] = useState<Sanstha | null>(null);
  const [moodFilter, setMoodFilter] = useState<string | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [comments, setComments] = useState<Record<string, PostComment[]>>({});
  const [loading, setLoading] = useState(true);
  const [openComments, setOpenComments] = useState<Post | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PostAuthor[]>([]);
  const [communityResults, setCommunityResults] = useState<Sanstha[]>([]);
  const [searchTab, setSearchTab] = useState<'people' | 'communities'>('people');
  const [searching, setSearching] = useState(false);
  const [communityTab, setCommunityTab] = useState<'feed' | 'notices'>('feed');
  const [likeBusyIds, setLikeBusyIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!filterId) {
      setActiveSanstha(null);
      return;
    }
    const local =
      sansthas.find((s) => s.id === filterId) ??
      communityResults.find((s) => s.id === filterId) ??
      null;
    if (local) {
      setActiveSanstha(local);
      return;
    }
    let cancelled = false;
    supabase
      .from('sansthas')
      .select('*')
      .eq('id', filterId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setActiveSanstha((data as Sanstha) ?? null);
      });
    return () => {
      cancelled = true;
    };
  }, [filterId, sansthas, communityResults]);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    let q = supabase
      .from('posts')
      .select(
        `id, user_id, image_url, caption, sanstha_id, category_id, created_at, visibility, mood, place_name, unlock_at, scheduled_at, family_id, is_notice, event_code, repost_of, repost_count,
         post_likes(user_id),
         comments(count)`
      )
      .order('created_at', { ascending: false })
      .limit(50);
    if (filterId) q = q.eq('sanstha_id', filterId);
    const { data, error } = await q;
    if (!error && data) {
      let rows = data as unknown as PostRow[];
      const hidden = await hiddenPostIds();
      if (hidden.size) rows = rows.filter((r) => !hidden.has(r.id));
      setPosts(await attachPostRelations(rows));
    } else if (error) {
      console.error('Failed to load posts:', error.message);
      setPosts([]);
    }
    setLoading(false);
  }, [filterId]);

  useEffect(() => {
    void fetchPosts();
  }, [fetchPosts, reloadKey]);

  useEffect(() => {
    const q = query.trim().replace(/[%_,()]/g, '');
    if (!q) {
      setResults([]);
      setCommunityResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = window.setTimeout(async () => {
      if (searchTab === 'communities') {
        const found = await searchPublicSansthas(query);
        setCommunityResults(found);
        setResults([]);
      } else {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, username, display_name, avatar_color')
          .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
          .limit(12);
        if (error) {
          console.error('Search failed:', error.message);
          setResults([]);
        } else {
          setResults((data ?? []) as PostAuthor[]);
        }
        setCommunityResults([]);
      }
      setSearching(false);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, searchTab]);

  const fetchComments = useCallback(async (postId: string) => {
    const { data } = await supabase
      .from('comments')
      .select('id, post_id, user_id, body, parent_id, created_at')
      .eq('post_id', postId)
      .order('created_at', { ascending: true });
    if (data) {
      const withProfiles = (await attachCommentProfiles(
        data as unknown as CommentRow[]
      )) as unknown as PostComment[];
      setComments((prev) => ({ ...prev, [postId]: withProfiles }));
    }
  }, []);

  useEffect(() => {
    if (openComments) void fetchComments(openComments.id);
  }, [openComments, fetchComments]);

  const toggleLike = useCallback(
    async (postId: string, currentlyLiked: boolean) => {
      const userId = session?.user.id;
      if (!userId || likeBusyIds.has(postId)) return;

      setLikeBusyIds((prev) => new Set(prev).add(postId));
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                post_likes: currentlyLiked
                  ? p.post_likes.filter((l) => l.user_id !== userId)
                  : p.post_likes.some((l) => l.user_id === userId)
                    ? p.post_likes
                    : [...p.post_likes, { user_id: userId }],
              }
            : p
        )
      );

      try {
        if (currentlyLiked) {
          const { error } = await supabase
            .from('post_likes')
            .delete()
            .eq('post_id', postId)
            .eq('user_id', userId);
          if (error) throw error;
        } else {
          const { error } = await supabase.from('post_likes').insert({ post_id: postId });
          if (error) throw error;
        }
      } catch (err) {
        console.error('Like toggle error:', err);
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  post_likes: currentlyLiked
                    ? p.post_likes.some((l) => l.user_id === userId)
                      ? p.post_likes
                      : [...p.post_likes, { user_id: userId }]
                    : p.post_likes.filter((l) => l.user_id !== userId),
                }
              : p
          )
        );
        onToast('Could not update like. Please try again.');
      } finally {
        setLikeBusyIds((prev) => {
          const next = new Set(prev);
          next.delete(postId);
          return next;
        });
      }
    },
    [session, likeBusyIds, onToast]
  );

  const addComment = useCallback(
    async (postId: string, body: string, parentId?: string | null) => {
      const userId = session?.user.id;
      const cleanBody = body.trim();
      if (!userId || !cleanBody) return;
      const payload: { post_id: string; body: string; parent_id?: string } = {
        post_id: postId,
        body: cleanBody,
      };
      if (parentId) payload.parent_id = parentId;

      const { data, error } = await supabase
        .from('comments')
        .insert(payload)
        .select('id, post_id, user_id, body, parent_id, created_at')
        .single();
      if (error) {
        onToast(error.message || 'Could not post comment');
        return;
      }
      if (data) {
        const [withProfile] = (await attachCommentProfiles([
          data as unknown as CommentRow,
        ])) as unknown as PostComment[];
        setComments((prev) => ({ ...prev, [postId]: [...(prev[postId] ?? []), withProfile] }));
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId ? { ...p, comments: [{ count: (p.comments?.[0]?.count ?? 0) + 1 }] } : p
          )
        );
      }
    },
    [session, onToast]
  );

  const deleteComment = useCallback(
    async (commentId: string) => {
      if (!openComments) return;
      const { error } = await supabase.from('comments').delete().eq('id', commentId);
      if (!error) {
        setComments((prev) => ({
          ...prev,
          [openComments.id]: (prev[openComments.id] ?? []).filter((c) => c.id !== commentId),
        }));
        setPosts((prev) =>
          prev.map((p) =>
            p.id === openComments.id
              ? { ...p, comments: [{ count: Math.max(0, (p.comments?.[0]?.count ?? 1) - 1) }] }
              : p
          )
        );
      } else {
        onToast(error.message || 'Could not delete comment');
      }
    },
    [openComments, onToast]
  );

  const sharePost = useCallback(
    async (post: Post) => {
      const origin = window.location.origin.replace('://www.', '://');
      const url = `${origin}/?post=${post.id}`;
      try {
        if (navigator.share) {
          await navigator.share({
            title: 'SnapManch',
            text: post.caption ?? 'Check out this snap',
            url,
          });
          return;
        }
        throw new Error('no native share');
      } catch {
        try {
          await navigator.clipboard.writeText(url);
          onToast('Link copied to clipboard');
        } catch {
          onToast(url);
        }
      }
    },
    [onToast]
  );

  const deletePost = useCallback(
    async (postId: string) => {
      const { error } = await supabase.from('posts').delete().eq('id', postId);
      if (!error) {
        setPosts((prev) => prev.filter((p) => p.id !== postId));
        onToast('Post deleted');
      } else {
        onToast(error.message || 'Could not delete post');
      }
    },
    [onToast]
  );

  const createSanstha = useCallback(
    async (
      name: string,
      emoji: string,
      color: string,
      description: string,
      city: string,
      isPrivate: boolean
    ): Promise<boolean> => {
      if (!session?.user.id) return false;
      const created = await createSansthaWithPrivacy(
        session.user.id,
        name,
        emoji,
        color,
        description,
        city,
        isPrivate
      );
      if (!created) return false;
      onSansthaCreated();
      return true;
    },
    [session, onSansthaCreated]
  );

  function formatTime(iso: string): string {
    const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
    if (seconds < 60) return 'just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  const userId = session?.user.id ?? '';
  const showSearch = query.trim().length > 0;
  const visiblePosts = moodFilter ? posts.filter((p) => p.mood === moodFilter) : posts;
  const noticePosts = visiblePosts.filter((p) => p.is_notice);
  const feedPosts = communityTab === 'notices' && filterId ? noticePosts : visiblePosts;

  const openCommentsList = openComments ? comments[openComments.id] ?? [] : [];

  return (
    <div className="pb-20">
      <div className="bg-white border-b border-slate-100 px-4 py-2.5">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="search"
            placeholder={t('searchPlaceholderUnified')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-full bg-slate-100 pl-10 pr-9 py-2.5 text-sm outline-none focus:ring-2 focus:ring-teal-200 focus:bg-white transition placeholder:text-slate-400"
          />
          {showSearch && (
            <button
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:bg-slate-200 transition"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {showSearch ? (
        <div className="bg-white min-h-[40vh]">
          <div className="flex gap-2 px-4 pt-3 pb-2">
            {(['people', 'communities'] as const).map((key) => (
              <button
                key={key}
                onClick={() => setSearchTab(key)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  searchTab === key
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {key === 'people' ? t('searchPeople') : t('searchCommunities')}
              </button>
            ))}
          </div>
          {searching ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-6 h-6 text-teal-600 animate-spin" />
            </div>
          ) : searchTab === 'people' ? (
            results.length === 0 ? (
              <div className="text-center py-14 px-6">
                <UserX className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.2} />
                <p className="text-sm font-semibold text-teal-900">{t('noPeopleFound')}</p>
                <p className="text-sm text-slate-500 mt-1">{t('tryAnotherName')}</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {results.map((r) => (
                  <li key={r.id}>
                    <button
                      onClick={() => {
                        setQuery('');
                        onOpenProfile(r.id);
                      }}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 active:bg-slate-100 transition"
                    >
                      <Avatar name={r.username} color={r.avatar_color} size="md" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-teal-900 truncate">
                          {r.display_name || r.username}
                        </p>
                        <p className="text-xs text-slate-400 truncate">@{r.username}</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )
          ) : communityResults.length === 0 ? (
            <div className="text-center py-14 px-6">
              <UserX className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.2} />
              <p className="text-sm font-semibold text-teal-900">{t('noCommunitiesFound')}</p>
              <p className="text-sm text-slate-500 mt-1">{t('tryAnotherName')}</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {communityResults.map((s) => (
                <li key={s.id}>
                  <button
                    onClick={() => {
                      setQuery('');
                      setFilterId(s.id);
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 active:bg-slate-100 transition"
                  >
                    <Avatar name={s.name} color={s.color} size="md" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-teal-900 truncate">
                        {s.emoji} {s.name}
                      </p>
                      <p className="text-xs text-slate-400 truncate">
                        {[s.category, s.city].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <>
          <StoriesBar
            currentUserId={userId}
            currentUser={
              profile
                ? {
                    username: profile.username,
                    displayName: profile.display_name ?? profile.username,
                    avatarColor: profile.avatar_color,
                  }
                : null
            }
            onOpenProfile={onOpenProfile}
            onToast={onToast}
          />
          <SansthaBar
            sansthas={sansthas}
            activeId={filterId}
            onSelect={(id) => {
              setFilterId(id);
              setCommunityTab('feed');
            }}
            onCreate={createSanstha}
            currentUserId={userId}
            onToast={onToast}
            onSansthaCreated={onSansthaCreated}
          />

          {filterId && activeSanstha && (
            <div className="bg-slate-50 border-b border-slate-100 px-4 pt-3 pb-1">
              <ul className="list-none p-0 m-0">
                <SansthaMembersPanel sanstha={activeSanstha} onToast={onToast} />
              </ul>
            </div>
          )}

          {filterId && (
            <div className="bg-white border-b border-slate-100 px-4 py-2 flex gap-2">
              {(['feed', 'notices'] as const).map((key) => (
                <button
                  key={key}
                  onClick={() => setCommunityTab(key)}
                  className={`flex-1 rounded-full py-1.5 text-xs font-semibold transition ${
                    communityTab === key
                      ? 'bg-teal-700 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {key === 'feed' ? t('communityOrg') : `📢 ${t('notices')}`}
                </button>
              ))}
            </div>
          )}

          <div className="bg-white border-b border-slate-100 px-4 py-2 flex gap-2 overflow-x-auto no-scrollbar">
            <button
              onClick={() => setMoodFilter(null)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                moodFilter === null
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {t('allMoods')}
            </button>
            {MOODS.map((m) => (
              <button
                key={m}
                onClick={() => setMoodFilter(moodFilter === m ? null : m)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  moodFilter === m
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {MOOD_EMOJI[m]} {moodLabel(lang, m)}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-7 h-7 text-teal-600 animate-spin" />
            </div>
          ) : feedPosts.length === 0 ? (
            <div className="text-center py-20 px-6">
              <p className="text-4xl mb-3">
                {communityTab === 'notices' ? '📢' : filterId ? '🪹' : '📷'}
              </p>
              <p className="text-base font-semibold text-teal-900">
                {communityTab === 'notices'
                  ? t('noNotices')
                  : filterId
                    ? t('noSnapsInCommunity')
                    : t('feedEmpty')}
              </p>
              <p className="text-sm text-slate-500 mt-1">
                {communityTab === 'notices'
                  ? t('noNoticesHint')
                  : filterId
                    ? t('beFirst')
                    : t('feedEmptyHint')}
              </p>
              {!filterId && onCreateClick && (
                <button
                  onClick={onCreateClick}
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-teal-700/25 transition active:scale-[0.98] hover:bg-teal-800"
                >
                  <Camera className="w-4 h-4" />
                  {t('createFirstSnap')}
                </button>
              )}
            </div>
          ) : (
            <div>
              {feedPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  comments={comments[post.id] ?? []}
                  likedByMe={post.post_likes.some((l) => l.user_id === userId)}
                  currentUserId={userId}
                  onToggleLike={toggleLike}
                  onAddComment={addComment}
                  onOpenComments={setOpenComments}
                  onShare={sharePost}
                  onDelete={deletePost}
                  onOpenProfile={onOpenProfile}
                  formatTime={formatTime}
                />
              ))}
            </div>
          )}

          {openComments && (
            <CommentsModal
              post={openComments}
              comments={openCommentsList}
              currentUserId={userId}
              onClose={() => setOpenComments(null)}
              onAdd={addComment}
              onDelete={deleteComment}
              onOpenProfile={onOpenProfile}
              formatTime={formatTime}
            />
          )}
        </>
      )}
    </div>
  );
}
