import { useState, useEffect, useCallback, useRef, type FormEvent } from 'react';
import {
  Loader2,
  LogOut,
  Grid3X3,
  Camera,
  Check,
  X,
  AlertTriangle,
  UserPlus,
  UserCheck,
  Home,
  Users,
  Clock,
  MapPin,
  Share2,
  Lock,
  CalendarClock,
  Trash2,
  Bookmark,
  BadgeCheck,
  MoreHorizontal,
  Flag,
  Ban,
  VolumeX,
  Moon,
  Sun,
  IdCard,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useFollow } from '@/lib/follows';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/context/ThemeContext';
import { attachPostRelations, type PostRow } from '@/lib/posts';
import { compressImage } from '@/lib/events';
import { mySavedPostIds, useBlockedUsers } from '@/lib/ids';
import Avatar from '@/components/Avatar';
import ReportModal from '@/components/ReportModal';
import PostModal from '@/components/PostModal';
import PostCard from '@/components/PostCard';
import DigitalIdCard from '@/components/DigitalIdCard';
import SocialLinksRow, { SOCIAL_FIELDS, type SocialLinks } from '@/components/SocialLinksRow';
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

type ProfileTab = 'posts' | 'saved' | 'family' | 'communities' | 'capsules' | 'scheduled';

export default function ProfileScreen({ viewingUserId, onToast }: ProfileScreenProps) {
  const { session, profile: myProfile, refreshProfile, signOut } = useAuth();
  const { t } = useI18n();
  const { buzurg, setBuzurg } = useBuzurg();
  const { dark, setDark } = useTheme();
  const { blocked, muted, block, unblock, mute, unmute } = useBlockedUsers();
  const currentUserId = session?.user.id ?? '';
  const targetId = viewingUserId ?? currentUserId;
  const isMe = targetId === currentUserId;

  const [profile, setProfile] = useState<ProfileType | null>(myProfile);
  const [posts, setPosts] = useState<Post[]>([]);
  const [savedPosts, setSavedPosts] = useState<Post[] | null>(null);
  const [mySansthas, setMySansthas] = useState<Sanstha[]>([]);
  const [sansthaRoles, setSansthaRoles] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [city, setCity] = useState('');
  const [links, setLinks] = useState<SocialLinks>({});
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [openPost, setOpenPost] = useState<Post | null>(null);
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [showIdCard, setShowIdCard] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [reportingUser, setReportingUser] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const avatarFileRef = useRef<HTMLInputElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);

  const { following, counts, toggle: toggleFollow, busy: followBusy } = useFollow(isMe ? null : targetId, currentUserId);

  const load = useCallback(async () => {
    if (!session?.user) return;
    setLoading(true);
    const [profileRes, postsRes, sansthaRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', targetId).maybeSingle(),
      supabase
        .from('posts')
        .select(
          `id, user_id, image_url, caption, sanstha_id, created_at, visibility, mood, unlock_at, scheduled_at, family_id, is_notice, event_code,
           post_likes(user_id),
           comments(count)`
        )
        .eq('user_id', targetId)
        .order('created_at', { ascending: false }),
      supabase
        .from('sansthas')
        .select('*')
        .eq('created_by', targetId)
        .order('created_at', { ascending: false }),
    ]);

    setProfile(profileRes.data ?? null);
    if (postsRes.data) setPosts(await attachPostRelations(postsRes.data as unknown as PostRow[]));
    else setPosts([]);

    const createdList: Sanstha[] = sansthaRes.data ?? [];
    const roleMap: Record<string, string> = {};
    for (const s of createdList) {
      roleMap[s.id] = 'Owner / Admin';
    }

    let allSansthas: Sanstha[] = [...createdList];
    const { data: memberRows } = await supabase
      .from('sanstha_members')
      .select('sanstha_id, role')
      .eq('user_id', targetId);

    if (memberRows && memberRows.length > 0) {
      const joinedIds = memberRows
        .map((m: { sanstha_id: string; role?: string }) => {
          if (m.sanstha_id && !roleMap[m.sanstha_id]) {
            roleMap[m.sanstha_id] = m.role ? m.role : 'Member';
          }
          return m.sanstha_id;
        })
        .filter((id: string) => id && !createdList.some((c) => c.id === id));

      if (joinedIds.length > 0) {
        const { data: joinedSansthas } = await supabase
          .from('sansthas')
          .select('*')
          .in('id', joinedIds);
        if (joinedSansthas) {
          allSansthas = [...allSansthas, ...(joinedSansthas as Sanstha[])];
        }
      }
    }

    setMySansthas(allSansthas);
    setSansthaRoles(roleMap);
    setLoading(false);
  }, [session, targetId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? '');
    setBio(profile?.bio ?? '');
    setCity(profile?.city ?? '');
    setLinks({
      link_instagram: profile?.link_instagram ?? '',
      link_youtube: profile?.link_youtube ?? '',
      link_facebook: profile?.link_facebook ?? '',
      link_website: profile?.link_website ?? '',
      link_whatsapp: profile?.link_whatsapp ?? '',
    });
  }, [profile]);

  useEffect(() => {
    if (!isMe) {
      setSavedPosts(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const ids = await mySavedPostIds();
      if (!ids.size || cancelled) {
        setSavedPosts([]);
        return;
      }
      const { data } = await supabase
        .from('posts')
        .select(
          `id, user_id, image_url, caption, sanstha_id, created_at, visibility, mood, unlock_at, scheduled_at, family_id, is_notice, event_code,
           post_likes(user_id),
           comments(count)`
        )
        .in('id', [...ids])
        .limit(100);
      if (!cancelled && data) setSavedPosts(await attachPostRelations(data as unknown as PostRow[]));
    })();
    return () => {
      cancelled = true;
    };
  }, [isMe]);

  useEffect(() => {
    if (!isMe) return;
    mySavedPostIds().then((ids) => setSavedIds(ids));
  }, [isMe, savedPosts]);

  async function uploadProfileImage(file: File, kind: 'avatar' | 'cover') {
    setUploadingMedia(true);
    try {
      const compressed = await compressImage(file);
      const path = `${currentUserId}/${kind}-${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage.from('posts').upload(path, compressed, {
        contentType: 'image/jpeg',
        upsert: false,
      });
      if (upErr) throw upErr;
      const { data: urlData } = supabase.storage.from('posts').getPublicUrl(path);
      const url = urlData.publicUrl;
      const { error: dbErr } = await supabase
        .from('profiles')
        .update(kind === 'avatar' ? { avatar_url: url } : { cover_url: url })
        .eq('id', currentUserId);
      if (dbErr) throw dbErr;
      await refreshProfile();
      await load();
      onToast(kind === 'avatar' ? t('profilePhoto') : t('coverPhoto'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploadingMedia(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        display_name: displayName.trim() || profile?.username,
        bio: bio.trim(),
        city: city.trim() || null,
        link_instagram: links.link_instagram?.trim() || null,
        link_youtube: links.link_youtube?.trim() || null,
        link_facebook: links.link_facebook?.trim() || null,
        link_website: links.link_website?.trim() || null,
        link_whatsapp: links.link_whatsapp?.trim() || null,
      })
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

  async function handleToggleLike(postId: string, liked: boolean) {
    if (liked) {
      await supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', currentUserId);
    } else {
      await supabase.from('post_likes').insert({ post_id: postId, user_id: currentUserId });
    }
    const refresh = await supabase
      .from('posts')
      .select(
        `id, user_id, image_url, caption, sanstha_id, created_at, visibility, mood, unlock_at, scheduled_at, family_id, is_notice, event_code,
         post_likes(user_id),
         comments(count)`
      )
      .eq('id', postId)
      .maybeSingle();
    if (refresh.data) {
      const [withRel] = await attachPostRelations([refresh.data as unknown as PostRow]);
      setPosts((prev) => prev.map((p) => (p.id === postId ? withRel : p)));
      setSavedPosts((prev) => (prev ? prev.map((p) => (p.id === postId ? withRel : p)) : prev));
    }
  }

  async function handleAddComment(postId: string, body: string) {
    await supabase.from('comments').insert({ post_id: postId, user_id: currentUserId, body });
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    const refresh = await supabase
      .from('posts')
      .select(
        `id, user_id, image_url, caption, sanstha_id, created_at, visibility, mood, unlock_at, scheduled_at, family_id, is_notice, event_code,
         post_likes(user_id),
         comments(count)`
      )
      .eq('id', postId)
      .maybeSingle();
    if (refresh.data) {
      const [withRel] = await attachPostRelations([refresh.data as unknown as PostRow]);
      setPosts((prev) => prev.map((p) => (p.id === postId ? withRel : p)));
    }
  }

  async function handleShare(post: Post) {
    const url = `${window.location.origin}/?post=${post.id}`;
    const message = post.caption ? `${post.caption.slice(0, 120)} — ${url}` : url;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  }

  async function handleDeletePost(postId: string) {
    await supabase.from('posts').delete().eq('id', postId);
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setSavedPosts((prev) => (prev ? prev.filter((p) => p.id !== postId) : prev));
    onToast('Post deleted');
  }

  async function handleToggleSave(postId: string, saved: boolean) {
    if (saved) {
      await supabase.from('post_saves').delete().eq('post_id', postId);
      setSavedPosts((prev) => (prev ? prev.filter((p) => p.id !== postId) : prev));
      onToast(t('unSavedOk'));
    } else {
      await supabase.from('post_saves').insert({ post_id: postId });
      onToast(t('savedOk'));
    }
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (saved) next.delete(postId);
      else next.add(postId);
      return next;
    });
  }

  async function deleteScheduledPost(postId: string) {
    const { error } = await supabase.from('posts').delete().eq('id', postId);
    if (!error) {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      onToast('Post deleted');
    }
  }

  const capsulePosts = posts.filter((p) => p.unlock_at);
  const scheduledPosts = posts.filter((p) => p.scheduled_at && new Date(p.scheduled_at).getTime() > Date.now());
  const now = Date.now();
  const isCapsuleLocked = (p: Post) => !!p.unlock_at && new Date(p.unlock_at).getTime() > now;
  const isBlocked = blocked.has(targetId);
  const isMuted = muted.has(targetId);

  const tabs: { key: ProfileTab; label: string; icon: typeof Grid3X3 }[] = [
    { key: 'posts', label: t('myPosts'), icon: Grid3X3 },
    ...(isMe ? [{ key: 'saved' as ProfileTab, label: t('savedTab'), icon: Bookmark }] : []),
    { key: 'family', label: t('family'), icon: Home },
    { key: 'communities', label: t('myCommunities'), icon: Users },
    { key: 'capsules', label: t('timeCapsules'), icon: CalendarClock },
    ...(isMe ? [{ key: 'scheduled' as ProfileTab, label: t('scheduled'), icon: Clock }] : []),
  ];

  return (
    <div className="pb-20">
      {/* Cover photo */}
      <div className="relative h-32 bg-gradient-to-r from-teal-700 via-emerald-600 to-teal-800 overflow-hidden">
        {profile?.cover_url && <img src={profile.cover_url} alt="Cover" className="w-full h-full object-cover" />}
        {isMe && (
          <>
            <input
              ref={coverFileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && uploadProfileImage(e.target.files[0], 'cover')}
            />
            <button
              onClick={() => coverFileRef.current?.click()}
              disabled={uploadingMedia}
              aria-label={t('coverPhoto')}
              className="absolute bottom-2 right-2 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition disabled:opacity-60"
            >
              {uploadingMedia ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            </button>
          </>
        )}
      </div>

      <div className="px-4 pb-2">
        <div className="flex items-end gap-4 -mt-9">
          <div className="relative">
            <Avatar
              name={profile?.username ?? '?'}
              color={profile?.avatar_color ?? 'from-teal-600 to-teal-800'}
              size="xl"
              ring
              imgUrl={profile?.avatar_url}
            />
            {isMe && (
              <>
                <input
                  ref={avatarFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && uploadProfileImage(e.target.files[0], 'avatar')}
                />
                <button
                  onClick={() => avatarFileRef.current?.click()}
                  disabled={uploadingMedia}
                  aria-label={t('profilePhoto')}
                  className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-teal-700 text-white shadow hover:bg-teal-800 transition disabled:opacity-60"
                >
                  {uploadingMedia ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                </button>
              </>
            )}
          </div>
          <div className="flex-1 grid grid-cols-3 gap-2 text-center pb-1">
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
          <div className="mt-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-teal-900">{profile?.display_name || profile?.username}</p>
                <p className="text-sm text-slate-500">@{profile?.username}</p>
              </div>
              {profile?.unique_id && (
                <button
                  onClick={() => setShowIdCard(true)}
                  className="shrink-0 flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-mono font-bold text-amber-700 hover:bg-amber-100 transition"
                  title={t('idCard')}
                >
                  <IdCard className="w-3.5 h-3.5" />
                  {profile.unique_id}
                </button>
              )}
            </div>
            {profile?.city && (
              <p className="inline-flex items-center gap-1 text-xs text-slate-500 mt-1">
                <MapPin className="w-3 h-3" />
                {profile.city}
              </p>
            )}
            {profile?.bio && <p className="text-sm text-slate-700 mt-2 leading-relaxed">{profile.bio}</p>}
            <SocialLinksRow links={profile ?? {}} className="mt-2.5" />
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
                <>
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
                  <div className="relative">
                    <button
                      onClick={() => setShowUserMenu((v) => !v)}
                      aria-label="More actions"
                      className="rounded-lg bg-slate-100 px-3 py-2 text-slate-600 hover:bg-slate-200 transition"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                    {showUserMenu && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} />
                        <div className="absolute right-0 top-full z-50 mt-1 w-48 rounded-xl bg-white border border-slate-200 shadow-lg py-1 animate-fade-in">
                          <button
                            onClick={() => {
                              setShowUserMenu(false);
                              setReportingUser(true);
                            }}
                            className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                          >
                            <Flag className="w-4 h-4" />
                            {t('report')}
                          </button>
                          <button
                            onClick={() => {
                              setShowUserMenu(false);
                              if (isMuted) {
                                unmute(targetId);
                                onToast(t('unmutedToast'));
                              } else {
                                mute(targetId);
                                onToast(t('mutedToast'));
                              }
                            }}
                            className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
                          >
                            <VolumeX className="w-4 h-4" />
                            {isMuted ? t('unmuteUser') : t('muteUser')}
                          </button>
                          <button
                            onClick={() => {
                              setShowUserMenu(false);
                              if (isBlocked) {
                                unblock(targetId);
                                onToast(t('unblockedToast'));
                              } else {
                                block(targetId);
                                onToast(t('blockedToast'));
                              }
                            }}
                            className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 transition"
                          >
                            <Ban className="w-4 h-4" />
                            {isBlocked ? t('unblockUser') : t('blockUser')}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </>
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

            <div className="pt-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">{t('socialLinks')}</p>
              <div className="space-y-2">
                {SOCIAL_FIELDS.map((f) => (
                  <div key={f.key} className="flex items-center gap-2">
                    <span className="w-20 shrink-0 text-xs font-semibold text-slate-500">{f.label}</span>
                    <input
                      type="text"
                      value={links[f.key] ?? ''}
                      onChange={(e) => setLinks((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      placeholder={f.placeholder}
                      maxLength={120}
                      className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
                    />
                  </div>
                ))}
              </div>
            </div>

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
                onClick={() => setDark(!dark)}
                className={`w-full flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${
                  dark ? 'border-teal-300 bg-teal-50 text-teal-900' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2">{dark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />} {t('darkMode')}</span>
                <span className={`relative inline-block h-5 w-9 rounded-full transition ${dark ? 'bg-teal-600' : 'bg-slate-300'}`}>
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${dark ? 'left-[18px]' : 'left-0.5'}`} />
                </span>
              </button>
              <p className="text-[11px] text-slate-400 mt-1">{t('darkModeHint')}</p>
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

        {tab === 'saved' && isMe && (
          <>
            {savedPosts === null ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-6 h-6 text-teal-600 animate-spin" />
              </div>
            ) : savedPosts.length === 0 ? (
              <div className="text-center py-14 px-6">
                <Bookmark className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.2} />
                <p className="text-sm font-semibold text-teal-900">{t('noSavedPosts')}</p>
                <p className="text-sm text-slate-500 mt-1">{t('noSavedPostsHint')}</p>
              </div>
            ) : (
              <ul className="grid grid-cols-3 gap-[2px] p-[2px]">
                {savedPosts.map((p) => (
                  <li key={p.id}>
                    <button
                      onClick={() => setOpenPost(p)}
                      className="relative aspect-square bg-slate-100 overflow-hidden w-full text-left"
                      aria-label="Open saved post"
                    >
                      {p.image_url ? (
                        <img src={p.image_url} alt={p.caption ?? 'Post'} className="w-full h-full object-cover" loading="lazy" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-teal-50 to-amber-50 p-2">
                          <span className="text-[10px] text-teal-900 line-clamp-6 leading-snug text-center">{p.caption}</span>
                        </div>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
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
              <ul className="space-y-3">
                {mySansthas.map((s) => (
                  <li key={s.id} className="space-y-1">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
                        {sansthaRoles[s.id] ?? (s.created_by === targetId ? 'Owner / Admin' : 'Member')}
                      </span>
                    </div>
                    <SansthaMembersPanel sanstha={s} onToast={onToast} />
                  </li>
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
          saved={savedIds.has(openPost.id)}
          onToggleSave={handleToggleSave}
          onClose={() => setOpenPost(null)}
          onDeleted={(postId) => {
            setOpenPost(null);
            setPosts((prev) => prev.filter((p) => p.id !== postId));
            onToast('Post deleted');
          }}
        />
      )}

      {showIdCard && profile?.unique_id && (
        <DigitalIdCard
          name={profile.display_name || profile.username}
          sub={`@${profile.username}${profile.city ? ` · ${profile.city}` : ''}`}
          uniqueId={profile.unique_id}
          color={profile.avatar_color}
          avatarUrl={profile.avatar_url}
          username={profile.username}
          onClose={() => setShowIdCard(false)}
          onToast={onToast}
        />
      )}

      {reportingUser && profile && (
        <ReportModal
          title="this user"
          onSubmit={async (reason, details) => {
            const { reportUser } = await import('@/lib/reports');
            await reportUser(targetId, reason, details);
          }}
          onClose={() => setReportingUser(false)}
          onDone={() => setReportingUser(false)}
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
