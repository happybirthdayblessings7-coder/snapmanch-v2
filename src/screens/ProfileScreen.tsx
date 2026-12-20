import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { Loader2, LogOut, Grid3X3, Camera, Check, X, AlertTriangle, UserPlus, UserCheck, Home, Users, Clock, MapPin, Share2, Lock, CalendarClock, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useFollow } from '@/lib/follows';
import { useI18n } from '@/lib/i18n';
import { attachPostRelations, type PostRow } from '@/lib/posts';
import Avatar from '@/components/Avatar';
import PostModal from '@/components/PostModal';
import FamilyPanel from '@/components/FamilyPanel';
import FamilyGroupsPanel from '@/components/FamilyGroupsPanel';
import SansthaMembersPanel from '@/components/SansthaMembersPanel';
import EventAlbumsPanel from '@/components/EventAlbumsPanel';
import { LegalLinkList } from '@/screens/LegalPage';
import { useBuzurg } from '@/context/BuzurgContext';
import type { Post, Profile as ProfileType, Sanstha } from '@/lib/types';

interface ProfileScreenProps {
  viewingUserId: string | null;
  onToast: (msg: string) => void;
  onDeleted?: () => void;
}

type ProfileTab = 'posts' | 'family' | 'communities' | 'capsules' | 'scheduled';

export default function ProfileScreen({ viewingUserId, onToast }: ProfileScreenProps) {
  const { session, profile: myProfile, refreshProfile, signOut } = useAuth();
  const { t } = useI18n();
  const { buzurg, setBuzurg } = useBuzurg();
  const currentUserId = session?.user.id ?? '';
  const targetId = viewingUserId ?? currentUserId;
  const isMe = targetId === currentUserId;

  const [profile, setProfile] = useState<ProfileType | null>(myProfile);
  const [posts, setPosts] = useState<Post[]>([]);
  const [mySansthas, setMySansthas] = useState<Sanstha[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [city, setCity] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [openPost, setOpenPost] = useState<Post | null>(null);
  const [tab, setTab] = useState<ProfileTab>('posts');

  const { following, counts, toggle: toggleFollow, busy: followBusy } = useFollow(isMe ? null : targetId, currentUserId);

  const load = useCallback(async () => {
    if (!session?.user) return;
    setLoading(true);
    const [profileRes, postsRes, sansthaRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', targetId).maybeSingle(),
      supabase
        .from('posts')
        .select(
          `id, user_id, image_url, caption, sanstha_id, created_at, visibility, mood, unlock_at, scheduled_at, family_id,
           post_likes(user_id),
           comments(count)`
        )
        .eq('user_id', targetId)
        .order('created_at', { ascending: false }),
      isMe
        ? supabase.from('sansthas').select('*').eq('created_by', targetId).order('created_at', { ascending: false })
        : Promise.resolve({ data: [] as Sanstha[] | null, error: null }),
    ]);
    setProfile(profileRes.data ?? null);
    if (postsRes.data) setPosts(await attachPostRelations(postsRes.data as unknown as PostRow[]));
    else setPosts([]);
    if (sansthaRes.data) setMySansthas(sansthaRes.data);
    setLoading(false);
  }, [session, targetId, isMe]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? '');
    setBio(profile?.bio ?? '');
    setCity(profile?.city ?? '');
  }, [profile]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: displayName.trim() || profile?.username, bio: bio.trim(), city: city.trim() || null })
      .eq('id', currentUserId);
    setSaving(false);
    if (!error) {
      await refreshProfile();
      setEditing(false);
      onToast(t('profileUpdated'));
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      const { error } = await supabase.rpc('delete_user_account');
      if (error) throw error;
      await signOut();
      onToast('Your account has been deleted');
    } catch (err) {
      setDeleting(false);
      setConfirmDelete(false);
      onToast(err instanceof Error ? err.message : 'Could not delete your account.');
    }
  }

  async function handleShareInvite() {
    const name = profile?.display_name || profile?.username || 'Your friend';
    const message = `${name} invites you to SnapManch — share moments and grow your community. Join: ${window.location.origin}/?ref=${profile?.username ?? ''}`;
    const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener');
  }

  const capsulePosts = posts.filter((p) => p.unlock_at);
  const scheduledPosts = posts.filter((p) => p.scheduled_at && new Date(p.scheduled_at).getTime() > Date.now());
  const now = Date.now();
  const isCapsuleLocked = (p: Post) => !!p.unlock_at && new Date(p.unlock_at).getTime() > now;

  async function deleteScheduledPost(postId: string) {
    const { error } = await supabase.from('posts').delete().eq('id', postId);
    if (!error) {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      onToast('Post deleted');
    }
  }

  const tabs: { key: ProfileTab; label: string; icon: typeof Grid3X3 }[] = [
    { key: 'posts', label: t('myPosts'), icon: Grid3X3 },
    { key: 'family', label: t('family'), icon: Home },
    { key: 'communities', label: t('myCommunities'), icon: Users },
    { key: 'capsules', label: t('timeCapsules'), icon: CalendarClock },
    ...(isMe ? [{ key: 'scheduled' as ProfileTab, label: t('scheduled'), icon: Clock }] : []),
  ];

  return (
    <div className="pb-20">
      <div className="px-4 pt-6 pb-2">
        <div className="flex items-center gap-5">
          <Avatar
            name={profile?.username ?? '?'}
            color={profile?.avatar_color ?? 'from-teal-600 to-teal-800'}
            size="xl"
            ring
          />
          <div className="flex-1 grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-lg font-bold text-teal-900">{posts.length}</p>
              <p className="text-[11px] text-slate-500">{t('posts')}</p>
            </div>
            <div>
              <p className="text-lg font-bold text-teal-900">{counts.followers}</p>
              <p className="text-[11px] text-slate-500">{t('followers')}</p>
            </div>
            <div>
              <p className="text-lg font-bold text-teal-900">{counts.following}</p>
              <p className="text-[11px] text-slate-500">{t('following')}</p>
            </div>
          </div>
        </div>

        {!editing ? (
          <div className="mt-4">
            <p className="font-bold text-teal-900">{profile?.display_name || profile?.username}</p>
            <p className="text-sm text-slate-500">@{profile?.username}</p>
            {profile?.city && (
              <p className="inline-flex items-center gap-1 text-xs text-slate-500 mt-1">
                <MapPin className="w-3 h-3" />
                {profile.city}
              </p>
            )}
            {profile?.bio && <p className="text-sm text-slate-700 mt-2 leading-relaxed">{profile.bio}</p>}
            <div className="flex gap-2 mt-4">
              {isMe ? (
                <>
                  <button
                    onClick={() => setEditing(true)}
                    className="flex-1 rounded-lg bg-slate-100 py-2 text-sm font-semibold text-teal-900 hover:bg-slate-200 transition"
                  >
                    {t('editProfile')}
                  </button>
                  <button
                    onClick={handleShareInvite}
                    className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 transition flex items-center gap-1.5"
                  >
                    <Share2 className="w-4 h-4" />
                    {t('shareInvite')}
                  </button>
                  <button
                    onClick={() => signOut()}
                    aria-label={t('logOut')}
                    className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-50 transition flex items-center gap-1.5"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <button
                  onClick={toggleFollow}
                  disabled={followBusy}
                  className={`flex-1 flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-60 ${
                    following
                      ? 'bg-slate-100 text-teal-900 hover:bg-slate-200'
                      : 'bg-teal-700 text-white shadow-md shadow-teal-700/25 hover:bg-teal-800'
                  }`}
                >
                  {followBusy ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : following ? (
                    <UserCheck className="w-4 h-4" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  {following ? t('followingBtn') : t('follow')}
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="mt-4 space-y-3">
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={t('displayName')}
              maxLength={40}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
            />
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder={t('aboutYou')}
              rows={2}
              maxLength={160}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none resize-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
            />
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={t('yourCityProfile')}
              maxLength={60}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 py-2 text-sm font-semibold text-white shadow-md shadow-teal-700/25 transition hover:bg-teal-800 disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                {t('save')}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition flex items-center gap-1.5"
              >
                <X className="w-4 h-4" />
                {t('cancel')}
              </button>
            </div>

            <div className="pt-4 mt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setBuzurg(!buzurg)}
                className={`w-full flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${
                  buzurg ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>👁 {t('buzurgMode')}</span>
                <span className={`relative inline-block h-5 w-9 rounded-full transition ${buzurg ? 'bg-amber-500' : 'bg-slate-300'}`}>
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${buzurg ? 'left-[18px]' : 'left-0.5'}`} />
                </span>
              </button>
              <p className="text-[11px] text-slate-400 mt-1">{t('buzurgHint')}</p>
            </div>

            <div className="pt-4 mt-2 border-t border-slate-200">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1">Legal & Support</p>
              <LegalLinkList />
            </div>

            <div className="pt-4 mt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="w-full rounded-lg border border-red-200 bg-red-50 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100 transition"
              >
                {t('deleteAccount')}
              </button>
              <p className="text-[11px] text-slate-400 mt-1.5 text-center">
                Permanently removes your profile, posts, stories, and communities.
              </p>
            </div>
          </form>
        )}
      </div>

      {/* Tabs */}
      <div className="border-t border-slate-100 mt-2">
        <div className="flex border-b border-slate-100 px-2 overflow-x-auto scrollbar-hide">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex-1 min-w-fit flex items-center justify-center gap-1.5 px-3 py-3 text-[11px] font-semibold uppercase tracking-wide border-b-2 transition whitespace-nowrap ${
                tab === key
                  ? 'border-teal-700 text-teal-900'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {tab === 'posts' && (
          <>
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-6 h-6 text-teal-600 animate-spin" />
              </div>
            ) : posts.length === 0 ? (
              <div className="text-center py-14 px-6">
                <Camera className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.2} />
                <p className="text-sm font-semibold text-teal-900">{t('noPostsYet')}</p>
                {isMe && <p className="text-sm text-slate-500 mt-1">{t('firstSnapHint')}</p>}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-[2px] p-[2px]">
                {posts.map((p) => {
                  const locked = isCapsuleLocked(p);
                  return (
                    <button
                      key={p.id}
                      onClick={() => setOpenPost(p)}
                      className="relative aspect-square bg-slate-100 group overflow-hidden text-left"
                      aria-label="Open post"
                    >
                      {p.image_url ? (
                        <img
                          src={p.image_url}
                          alt={p.caption ?? 'Post'}
                          className={`w-full h-full object-cover ${locked ? 'blur-md scale-110' : ''}`}
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-teal-50 to-amber-50 p-2">
                          <span className={`text-[10px] text-teal-900 line-clamp-6 leading-snug text-center ${locked ? 'blur-sm' : ''}`}>
                            {p.caption}
                          </span>
                        </div>
                      )}
                      {locked && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/60 flex items-center justify-center">
                          <Lock className="w-3 h-3 text-white" />
                        </span>
                      )}
                      {p.visibility === 'family' && !locked && (
                        <span className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-amber-500/90 flex items-center justify-center">
                          <Home className="w-3 h-3 text-white" />
                        </span>
                      )}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1 text-white text-xs font-semibold">
                        <span>♥ {p.post_likes?.length ?? 0}</span>
                        <span>💬 {p.comments?.[0]?.count ?? 0}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {tab === 'family' && (
          <>
            {isMe ? (
              <div className="space-y-5 pt-4">
                <FamilyPanel currentUserId={currentUserId} onToast={onToast} />
                <div>
                  <div className="px-4 mb-3">
                    <h3 className="text-base font-bold text-teal-900">{t('familyGroups')}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{t('privateHint')}</p>
                  </div>
                  <FamilyGroupsPanel onToast={onToast} />
                </div>
              </div>
            ) : (
              <p className="text-center text-sm text-slate-500 py-12">{t('familyCircle')}</p>
            )}
          </>
        )}

        {tab === 'communities' && (
          <div className="px-4 py-4">
            {mySansthas.length === 0 ? (
              <div className="text-center py-10 px-6">
                <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.2} />
                <p className="text-sm font-semibold text-teal-900">{t('myCommunities')}</p>
                <p className="text-sm text-slate-500 mt-1">{t('beFirst')}</p>
              </div>
            ) : (
              <ul className="space-y-2">
                {mySansthas.map((s) => (
                  <SansthaMembersPanel key={s.id} sanstha={s} onToast={onToast} />
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === 'communities' && isMe && (
          <div className="border-t-8 border-slate-50">
            <div className="px-4 pt-5 pb-1">
              <h3 className="text-base font-bold text-teal-900">{t('eventAlbums')}</h3>
              <p className="text-xs text-slate-500 mt-0.5">Share a QR code so guests can add photos to an album.</p>
            </div>
            <EventAlbumsPanel onToast={onToast} />
          </div>
        )}

        {tab === 'scheduled' && isMe && (
          <>
            {scheduledPosts.length === 0 ? (
              <div className="text-center py-14 px-6">
                <Clock className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.2} />
                <p className="text-sm font-semibold text-teal-900">{t('scheduledEmpty')}</p>
                <p className="text-sm text-slate-500 mt-1">{t('scheduledEmptyHint')}</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {scheduledPosts.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-12 h-12 rounded-xl bg-teal-50 overflow-hidden shrink-0 flex items-center justify-center">
                      {p.image_url ? (
                        <img src={p.image_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                      ) : (
                        <Clock className="w-5 h-5 text-teal-700" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-teal-900 truncate">{p.caption || t('newPost')}</p>
                      <p className="text-xs text-teal-700 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        {t('scheduled')}: {new Date(p.scheduled_at!).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                      </p>
                    </div>
                    <button
                      onClick={() => deleteScheduledPost(p.id)}
                      aria-label={t('removeMember')}
                      className="p-2 rounded-full text-red-500 hover:bg-red-50 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {tab === 'capsules' && (
          <>
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-6 h-6 text-teal-600 animate-spin" />
              </div>
            ) : capsulePosts.length === 0 ? (
              <div className="text-center py-14 px-6">
                <CalendarClock className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.2} />
                <p className="text-sm font-semibold text-teal-900">{t('noCapsules')}</p>
                <p className="text-sm text-slate-500 mt-1">{t('noCapsulesHint')}</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {capsulePosts.map((p) => {
                  const locked = isCapsuleLocked(p);
                  return (
                    <li key={p.id}>
                      <button
                        onClick={() => setOpenPost(p)}
                        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 transition"
                      >
                        <div className="w-12 h-12 rounded-xl bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                          {p.image_url ? (
                            <img
                              src={p.image_url}
                              alt=""
                              className={`w-full h-full object-cover ${locked ? 'blur-md scale-125' : ''}`}
                              loading="lazy"
                            />
                          ) : (
                            <CalendarClock className={`w-5 h-5 text-teal-700 ${locked ? 'opacity-70' : ''}`} />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-semibold text-teal-900 truncate ${locked ? 'blur-sm' : ''}`}>
                            {p.caption || t('lockedPost')}
                          </p>
                          <p className="text-xs text-amber-700 flex items-center gap-1 mt-0.5">
                            {locked ? (
                              <>
                                <Lock className="w-3 h-3" />
                                {t('unlocksOn')}{' '}
                                {new Date(p.unlock_at!).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                              </>
                            ) : (
                              t('lockedPost')
                            )}
                          </p>
                        </div>
                        {locked ? <Lock className="w-4 h-4 text-amber-600 shrink-0" /> : <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>

      {openPost && (
        <PostModal
          post={openPost}
          currentUserId={currentUserId}
          onClose={() => setOpenPost(null)}
          onDeleted={(postId) => {
            setOpenPost(null);
            setPosts((prev) => prev.filter((p) => p.id !== postId));
            onToast('Post deleted');
          }}
        />
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setConfirmDelete(false)}>
          <div
            className="bg-white w-full max-w-sm rounded-2xl p-6 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-base font-bold text-teal-900">Delete your account?</h3>
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Are you sure? This will permanently delete your profile, posts, stories, and communities. This cannot be
              undone.
            </p>
            <div className="flex gap-2 mt-5">
              <button
                onClick={handleDeleteAccount}
                disabled={deleting}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                {deleting ? 'Deleting…' : 'Yes, delete everything'}
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
                className="rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
