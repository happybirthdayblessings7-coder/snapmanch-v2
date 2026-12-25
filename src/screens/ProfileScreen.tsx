import { useState, useEffect, useCallback, useRef, type FormEvent } from 'react';
import {
  Loader2, LogOut, Grid3X3, Camera, Check, X, AlertTriangle, UserPlus, UserCheck,
  Home, Users, Clock, MapPin, Share2, Lock, CalendarClock, Trash2, Bookmark,
  MoreHorizontal, Flag, Ban, VolumeX, Moon, Sun, IdCard, MessageSquare,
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
  onOpenProfile?: (userId: string) => void;
}
type ProfileTab = 'posts' | 'saved' | 'family' | 'communities' | 'capsules' | 'scheduled';
type ProfileExtended = ProfileType & {
  is_private?: boolean;
  dm_profile_enabled?: boolean;
  dm_family_enabled?: boolean;
  dm_community_enabled?: boolean;
};

const POST_SELECT_FIELDS =
  'id, user_id, image_url, caption, sanstha_id, created_at, visibility, mood, place_name, unlock_at, scheduled_at, family_id, is_notice, event_code, repost_of, repost_count, post_likes(user_id), comments(count)';

export default function ProfileScreen({
  viewingUserId,
  onToast,
  onOpenProfile,
}: ProfileScreenProps) {
  const { session, profile: myProfile, refreshProfile, signOut } = useAuth();
  const { t } = useI18n();
  const { buzurg, setBuzurg } = useBuzurg();
  const { dark, setDark } = useTheme();
  const { blocked, muted, block, unblock, mute, unmute } = useBlockedUsers();
  const currentUserId = session?.user.id ?? '';
  const targetId = viewingUserId ?? currentUserId;
  const isMe = Boolean(currentUserId) && targetId === currentUserId;

  const [profile, setProfile] = useState<ProfileExtended | null>(
    isMe ? (myProfile as ProfileExtended | null) : null
  );
  const [posts, setPosts] = useState<Post[]>([]);
  const [savedPosts, setSavedPosts] = useState<Post[] | null>(null);
  const [mySansthas, setMySansthas] = useState<Sanstha[]>([]);
  const [sansthaRoles, setSansthaRoles] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [city, setCity] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [dmProfileEnabled, setDmProfileEnabled] = useState(false);
  const [dmFamilyEnabled, setDmFamilyEnabled] = useState(false);
  const [dmCommunityEnabled, setDmCommunityEnabled] = useState(false);
  const [links, setLinks] = useState<SocialLinks>({});
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [openPost, setOpenPost] = useState<Post | null>(null);
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [showIdCard, setShowIdCard] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [reportingUser, setReportingUser] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [followModal, setFollowModal] = useState<'followers' | 'following' | null>(null);
  const [followUsers, setFollowUsers] = useState<ProfileExtended[]>([]);
  const [followListLoading, setFollowListLoading] = useState(false);
  const avatarFileRef = useRef<HTMLInputElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);
  const loadSeqRef = useRef(0);

  const { following, counts, toggle: toggleFollow, busy: followBusy } =
    useFollow(targetId || null, currentUserId || null, onToast);

  useEffect(() => {
    setEditing(false);
    setShowUserMenu(false);
    setConfirmDelete(false);
    setConfirmLogout(false);
    setFollowModal(null);
    setFollowUsers([]);
    setOpenPost(null);
    setTab('posts');
    setPosts([]);
    setMySansthas([]);
    setSansthaRoles({});
    setProfile(isMe ? (myProfile as ProfileExtended | null) : null);
    if (!isMe) setSavedPosts(null);
  }, [targetId, isMe, myProfile]);

  const load = useCallback(async () => {
    if (!session?.user || !targetId) return;
    const seq = ++loadSeqRef.current;
    setLoading(true);
    const [profileRes, postsRes, sansthaRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', targetId).maybeSingle(),
      supabase
        .from('posts')
        .select(POST_SELECT_FIELDS)
        .eq('user_id', targetId)
        .order('created_at', { ascending: false }),
      supabase
        .from('sansthas')
        .select('*')
        .eq('created_by', targetId)
        .order('created_at', { ascending: false }),
    ]);
    if (seq !== loadSeqRef.current) return;

    if (profileRes.error) {
      console.error('Profile fetch error:', profileRes.error);
    }
    setProfile((profileRes.data as ProfileExtended | null) ?? null);

    if (postsRes.error) {
      console.error('Posts fetch error:', postsRes.error);
      onToast(postsRes.error.message || 'Could not load posts');
      setPosts([]);
    } else if (postsRes.data) {
      try {
        const attached = await attachPostRelations(postsRes.data as unknown as PostRow[]);
        if (seq !== loadSeqRef.current) return;
        setPosts(attached);
      } catch (err) {
        console.error('Post relations error:', err);
        if (seq !== loadSeqRef.current) return;
        setPosts(postsRes.data as unknown as Post[]);
      }
    } else {
      setPosts([]);
    }

    if (sansthaRes.error) {
      console.error('Sansthas fetch error:', sansthaRes.error);
    }
    const createdList: Sanstha[] = sansthaRes.data ?? [];
    const roleMap: Record<string, string> = {};
    for (const s of createdList) roleMap[s.id] = 'Owner / Admin';
    let allSansthas: Sanstha[] = [...createdList];
    const { data: memberRows } = await supabase
      .from('sanstha_members')
      .select('sanstha_id, role')
      .eq('user_id', targetId);
    if (seq !== loadSeqRef.current) return;
    if (memberRows?.length) {
      const joinedIds = memberRows
        .map((m: { sanstha_id: string; role?: string }) => {
          if (m.sanstha_id && !roleMap[m.sanstha_id]) roleMap[m.sanstha_id] = m.role || 'Member';
          return m.sanstha_id;
        })
        .filter((id: string) => id && !createdList.some((c) => c.id === id));
      if (joinedIds.length) {
        const { data: joinedSansthas } = await supabase
          .from('sansthas')
          .select('*')
          .in('id', joinedIds);
        if (seq !== loadSeqRef.current) return;
        if (joinedSansthas) allSansthas = [...allSansthas, ...(joinedSansthas as Sanstha[])];
      }
    }
    setMySansthas(allSansthas);
    setSansthaRoles(roleMap);
    setLoading(false);
  }, [session, targetId, onToast]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!followModal || !targetId) return;
    let cancelled = false;
    setFollowUsers([]);
    setFollowListLoading(true);
    (async () => {
      try {
        const rowsRes =
          followModal === 'followers'
            ? await supabase.from('follows').select('follower_id').eq('following_id', targetId)
            : await supabase.from('follows').select('following_id').eq('follower_id', targetId);
        const ids = Array.from(
          new Set(
            (rowsRes.data ?? [])
              .map((r: Record<string, string>) =>
                followModal === 'followers' ? r.follower_id : r.following_id
              )
              .filter((id) => Boolean(id) && id !== targetId)
          )
        );
        if (!ids.length || cancelled) {
          if (!cancelled) setFollowUsers([]);
          return;
        }
        const { data: profs } = await supabase
          .from('profiles')
          .select('id, username, display_name, avatar_color, avatar_url, city')
          .in('id', ids);
        if (!cancelled) {
          const pmap = new Map((profs ?? []).map((p) => [p.id, p as ProfileExtended]));
          setFollowUsers(ids.map((id) => pmap.get(id)).filter((p): p is ProfileExtended => !!p));
        }
      } finally {
        if (!cancelled) setFollowListLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [followModal, targetId]);

  useEffect(() => {
    setDisplayName(profile?.display_name ?? '');
    setBio(profile?.bio ?? '');
    setCity(profile?.city ?? '');
    setIsPrivate(Boolean(profile?.is_private));
    setDmProfileEnabled(Boolean(profile?.dm_profile_enabled));
    setDmFamilyEnabled(Boolean(profile?.dm_family_enabled));
    setDmCommunityEnabled(Boolean(profile?.dm_community_enabled));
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
        if (!cancelled) setSavedPosts([]);
        return;
      }
      const { data, error } = await supabase
        .from('posts')
        .select(POST_SELECT_FIELDS)
        .in('id', [...ids])
        .limit(100);
      if (error) {
        console.error('Saved posts fetch error:', error);
        if (!cancelled) setSavedPosts([]);
        return;
      }
      if (!cancelled && data) {
        try {
          setSavedPosts(await attachPostRelations(data as unknown as PostRow[]));
        } catch (err) {
          console.error('Saved post relations error:', err);
          setSavedPosts(data as unknown as Post[]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isMe]);

  useEffect(() => {
    if (isMe) void mySavedPostIds().then(setSavedIds);
  }, [isMe, savedPosts]);

  async function uploadProfileImage(file: File, kind: 'avatar' | 'cover') {
    if (!currentUserId) return;
    setUploadingMedia(true);
    try {
      const compressed = await compressImage(file);
      const path = `${currentUserId}/${kind}-${Date.now()}.jpg`;
      const { error: upErr } = await supabase.storage
        .from('posts')
        .upload(path, compressed, { contentType: 'image/jpeg', upsert: false });
      if (upErr) throw upErr;
      const url = supabase.storage.from('posts').getPublicUrl(path).data.publicUrl;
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
    if (!currentUserId) return;
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        display_name: displayName.trim() || profile?.username,
        bio: bio.trim(),
        city: city.trim() || null,
        is_private: isPrivate,
        dm_profile_enabled: dmProfileEnabled,
        dm_family_enabled: dmFamilyEnabled,
        dm_community_enabled: dmCommunityEnabled,
        link_instagram: links.link_instagram?.trim() || null,
        link_youtube: links.link_youtube?.trim() || null,
        link_facebook: links.link_facebook?.trim() || null,
        link_website: links.link_website?.trim() || null,
        link_whatsapp: links.link_whatsapp?.trim() || null,
      })
      .eq('id', currentUserId);
    setSaving(false);
    if (error) {
      onToast(error.message || 'Could not save profile');
      return;
    }
    await refreshProfile();
    await load();
    setEditing(false);
    onToast(t('profileUpdated'));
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
    const ref = encodeURIComponent(profile?.username ?? '');
    const origin = window.location.origin.replace('://www.', '://');
    const inviteUrl = ref ? `${origin}/?ref=${ref}` : origin;
    const message = `${name} invites you to SnapManch — share moments and grow your community. Join: ${inviteUrl}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'SnapManch Invite',
          text: `${name} invites you to SnapManch — share moments and grow your community.`,
          url: inviteUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard?.writeText(message);
      onToast('Invite link copied');
    } catch {
      // ignore clipboard error
    }

    window.open(
      `https://wa.me/?text=${encodeURIComponent(message)}`,
      '_blank',
      'noopener,noreferrer'
    );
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
  const scheduledPosts = posts.filter(
    (p) => p.scheduled_at && new Date(p.scheduled_at).getTime() > Date.now()
  );
  const now = Date.now();
  const isCapsuleLocked = (p: Post) => !!p.unlock_at && new Date(p.unlock_at).getTime() > now;
  const isBlocked = blocked.has(targetId);
  const isMuted = muted.has(targetId);
  const profileDmOn = Boolean(profile?.dm_profile_enabled);
  const tabs: { key: ProfileTab; label: string; icon: typeof Grid3X3 }[] = [
    { key: 'posts', label: t('myPosts'), icon: Grid3X3 },
    ...(isMe ? [{ key: 'saved' as ProfileTab, label: t('savedTab'), icon: Bookmark }] : []),
    { key: 'family', label: t('family'), icon: Home },
    { key: 'communities', label: t('myCommunities'), icon: Users },
    { key: 'capsules', label: t('timeCapsules'), icon: CalendarClock },
    ...(isMe ? [{ key: 'scheduled' as ProfileTab, label: t('scheduled'), icon: Clock }] : []),
  ];

  return (
    <div className="pb-20 snapmanch-shell overflow-x-hidden">
      <div className="relative h-32 bg-gradient-to-r from-teal-700 via-emerald-600 to-teal-800 overflow-hidden">
        {profile?.cover_url && (
          <img src={profile.cover_url} alt="Cover" className="w-full h-full object-cover" />
        )}
        {isMe && (
          <>
            <input
              ref={coverFileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) =>
                e.target.files?.[0] && void uploadProfileImage(e.target.files[0], 'cover')
              }
            />
            <button
              type="button"
              onClick={() => coverFileRef.current?.click()}
              disabled={uploadingMedia}
              aria-label={t('coverPhoto')}
              className="absolute bottom-2 right-2 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition disabled:opacity-60"
            >
              {uploadingMedia ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Camera className="w-4 h-4" />
              )}
            </button>
          </>
        )}
      </div>

      <div className="px-4 pb-2">
        <div className="flex items-end gap-3 -mt-9 min-w-0">
          <div className="relative shrink-0">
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
                  onChange={(e) =>
                    e.target.files?.[0] && void uploadProfileImage(e.target.files[0], 'avatar')
                  }
                />
                <button
                  type="button"
                  onClick={() => avatarFileRef.current?.click()}
                  disabled={uploadingMedia}
                  aria-label={t('profilePhoto')}
                  className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-teal-700 text-white shadow hover:bg-teal-800 transition disabled:opacity-60"
                >
                  {uploadingMedia ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                </button>
              </>
            )}
          </div>
          <div className="flex-1 min-w-0 grid grid-cols-3 gap-1 text-center pb-1 snapmanch-profile-stats">
            <div className="min-w-0">
              <p className="text-base sm:text-lg font-bold text-teal-900 tabular-nums">{posts.length}</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">{t('posts')}</p>
            </div>
            <button
              type="button"
              onClick={() => setFollowModal('followers')}
              className="min-w-0 rounded-lg hover:bg-slate-50 transition"
            >
              <p className="text-base sm:text-lg font-bold text-teal-900 tabular-nums">{counts.followers}</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">{t('followers')}</p>
            </button>
            <button
              type="button"
              onClick={() => setFollowModal('following')}
              className="min-w-0 rounded-lg hover:bg-slate-50 transition"
            >
              <p className="text-base sm:text-lg font-bold text-teal-900 tabular-nums">{counts.following}</p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 truncate">{t('following')}</p>
            </button>
          </div>
        </div>

        {!editing ? (
          <div className="mt-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <p className="font-bold text-teal-900 notranslate">
                    {profile?.display_name || profile?.username}
                  </p>
                  {profile?.is_private && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      <Lock className="w-2.5 h-2.5" /> Private
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-500 notranslate">@{profile?.username}</p>
              </div>
              {isMe && profile?.unique_id && (
                <button
                  type="button"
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
            {profile?.bio && (
              <p className="text-sm text-slate-700 mt-2 leading-relaxed">{profile.bio}</p>
            )}
            <SocialLinksRow links={profile ?? {}} className="mt-2.5" />
            <div className="flex items-center gap-2 mt-4 min-w-0">
              {isMe ? (
                <>
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    className="flex-1 min-w-0 rounded-lg bg-slate-100 px-2.5 py-2 text-xs sm:text-sm font-semibold text-teal-900 hover:bg-slate-200 transition truncate"
                  >
                    {t('editProfile')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareInvite()}
                    className="flex-1 min-w-0 rounded-lg bg-slate-100 px-2.5 py-2 text-xs sm:text-sm font-semibold text-emerald-700 hover:bg-emerald-50 transition flex items-center justify-center gap-1.5 truncate"
                  >
                    <Share2 className="w-4 h-4 shrink-0" />
                    <span className="truncate">{t('shareInvite')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmLogout(true)}
                    aria-label={t('logOut')}
                    className="shrink-0 rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-50 transition flex items-center justify-center"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void toggleFollow()}
                    disabled={followBusy}
                    className={`flex-1 min-w-0 flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-60 ${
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
                    <span className="truncate">{following ? t('followingBtn') : t('follow')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onToast(
                        profileDmOn
                          ? 'Direct messages are enabled for this profile (chat inbox coming in next sprint).'
                          : 'Direct messages are off for this profile.'
                      )
                    }
                    className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition flex items-center gap-1 ${
                      profileDmOn
                        ? 'bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4" />
                    {profileDmOn ? 'DM' : 'DM Off'}
                  </button>
                  <div className="relative shrink-0">
                    <button
                      type="button"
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
                            type="button"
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
                            type="button"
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
                            type="button"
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
          <form onSubmit={(e) => void handleSave(e)} className="mt-4 space-y-3">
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

            <div className="pt-2 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                Privacy & DM Toggles
              </p>
              <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                <span>Private profile</span>
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  className="h-4 w-4 accent-teal-700"
                />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                <span>Profile DM</span>
                <input
                  type="checkbox"
                  checked={dmProfileEnabled}
                  onChange={(e) => setDmProfileEnabled(e.target.checked)}
                  className="h-4 w-4 accent-teal-700"
                />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                <span>Family DM</span>
                <input
                  type="checkbox"
                  checked={dmFamilyEnabled}
                  onChange={(e) => setDmFamilyEnabled(e.target.checked)}
                  className="h-4 w-4 accent-teal-700"
                />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
                <span>Communities DM</span>
                <input
                  type="checkbox"
                  checked={dmCommunityEnabled}
                  onChange={(e) => setDmCommunityEnabled(e.target.checked)}
                  className="h-4 w-4 accent-teal-700"
                />
              </label>
            </div>

            <div className="pt-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1.5">
                {t('socialLinks')}
              </p>
              <div className="space-y-2">
                {SOCIAL_FIELDS.map((f) => (
                  <div key={f.key} className="flex items-center gap-2">
                    <span className="w-20 shrink-0 text-xs font-semibold text-slate-500">
                      {f.label}
                    </span>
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
                  dark
                    ? 'border-teal-300 bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className="flex items-center gap-2">
                  {dark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />} {t('darkMode')}
                </span>
                <span
                  className={`relative inline-block h-5 w-9 rounded-full transition ${
                    dark ? 'bg-teal-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                      dark ? 'left-[18px]' : 'left-0.5'
                    }`}
                  />
                </span>
              </button>
              <p className="text-[11px] text-slate-400 mt-1">{t('darkModeHint')}</p>
            </div>

            <div className="pt-4 mt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setBuzurg(!buzurg)}
                className={`w-full flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-semibold transition ${
                  buzurg
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>👁 {t('buzurgMode')}</span>
                <span
                  className={`relative inline-block h-5 w-9 rounded-full transition ${
                    buzurg ? 'bg-amber-500' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                      buzurg ? 'left-[18px]' : 'left-0.5'
                    }`}
                  />
                </span>
              </button>
              <p className="text-[11px] text-slate-400 mt-1">{t('buzurgHint')}</p>
            </div>

            <div className="pt-4 mt-2 border-t border-slate-200">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-1">
                Legal & Support
              </p>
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
            </div>
          </form>
        )}
      </div>

      <div className="border-t border-slate-100 mt-2">
        <div className="flex border-b border-slate-100 px-2 overflow-x-auto scroll-smooth snapmanch-tabs-scroll no-scrollbar notranslate">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`shrink-0 whitespace-nowrap flex items-center justify-center gap-1.5 px-3 py-3 text-[11px] font-semibold uppercase tracking-wide border-b-2 transition ${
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

        {tab === 'posts' &&
          (loading ? (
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
                    type="button"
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
                        <span
                          className={`text-[10px] text-teal-900 line-clamp-6 leading-snug text-center ${
                            locked ? 'blur-sm' : ''
                          }`}
                        >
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
          ))}

        {tab === 'saved' &&
          isMe &&
          (savedPosts === null ? (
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
                    type="button"
                    onClick={() => setOpenPost(p)}
                    className="relative aspect-square bg-slate-100 overflow-hidden w-full text-left"
                    aria-label="Open saved post"
                  >
                    {p.image_url ? (
                      <img
                        src={p.image_url}
                        alt={p.caption ?? 'Post'}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-teal-50 to-amber-50 p-2">
                        <span className="text-[10px] text-teal-900 line-clamp-6 leading-snug text-center">
                          {p.caption}
                        </span>
                      </div>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ))}

        {tab === 'family' &&
          (isMe ? (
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
          ))}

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
              <p className="text-xs text-slate-500 mt-0.5">
                Share a QR code so guests can add photos to an album.
              </p>
            </div>
            <EventAlbumsPanel onToast={onToast} />
          </div>
        )}

        {tab === 'scheduled' &&
          isMe &&
          (scheduledPosts.length === 0 ? (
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
                    <p className="text-sm font-semibold text-teal-900 truncate">
                      {p.caption || t('newPost')}
                    </p>
                    <p className="text-xs text-teal-700 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" />
                      {t('scheduled')}:{' '}
                      {new Date(p.scheduled_at!).toLocaleString(undefined, {
                        day: 'numeric',
                        month: 'short',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteScheduledPost(p.id)}
                    aria-label={t('removeMember')}
                    className="p-2 rounded-full text-red-500 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          ))}

        {tab === 'capsules' &&
          (loading ? (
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
                      type="button"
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
                          <CalendarClock
                            className={`w-5 h-5 text-teal-700 ${locked ? 'opacity-70' : ''}`}
                          />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-sm font-semibold text-teal-900 truncate ${
                            locked ? 'blur-sm' : ''
                          }`}
                        >
                          {p.caption || t('lockedPost')}
                        </p>
                        <p className="text-xs text-amber-700 flex items-center gap-1 mt-0.5">
                          {locked ? (
                            <>
                              <Lock className="w-3 h-3" />
                              {t('unlocksOn')}{' '}
                              {new Date(p.unlock_at!).toLocaleDateString(undefined, {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </>
                          ) : (
                            t('lockedPost')
                          )}
                        </p>
                      </div>
                      {locked ? (
                        <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : (
                        <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          ))}
      </div>

      {followModal && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setFollowModal(null)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-2xl p-4 shadow-xl max-h-[75vh] overflow-y-auto animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
              <h3 className="text-sm font-bold text-teal-900 capitalize">{followModal}</h3>
              <button
                type="button"
                onClick={() => setFollowModal(null)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-100"
                aria-label={t('close')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {followListLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-5 h-5 text-teal-600 animate-spin" />
              </div>
            ) : followUsers.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No users here yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {followUsers.map((u) => (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setFollowModal(null);
                        onOpenProfile?.(u.id);
                      }}
                      className="w-full py-2.5 flex items-center gap-3 text-left hover:bg-slate-50 px-1 rounded-lg"
                    >
                      <Avatar
                        name={u.username}
                        color={u.avatar_color}
                        size="sm"
                        imgUrl={u.avatar_url}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-teal-900 truncate notranslate">
                          {u.display_name || u.username}
                        </p>
                        <p className="text-xs text-slate-400 truncate notranslate">@{u.username}</p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {openPost && (
        <PostModal
          post={openPost}
          currentUserId={currentUserId}
          saved={savedIds.has(openPost.id)}
          onToggleSave={(postId, saved) => void handleToggleSave(postId, saved)}
          onClose={() => setOpenPost(null)}
          onDeleted={(postId) => {
            setOpenPost(null);
            setPosts((prev) => prev.filter((p) => p.id !== postId));
            onToast('Post deleted');
          }}
        />
      )}

      {isMe && showIdCard && profile?.unique_id && (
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

      {confirmLogout && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setConfirmLogout(false)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-2xl p-6 animate-fade-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-teal-900">Log out of SnapManch?</h3>
            <p className="text-sm text-slate-600 mt-1.5">You can sign back in anytime.</p>
            <div className="flex gap-2 mt-5">
              <button
                type="button"
                onClick={() => {
                  setConfirmLogout(false);
                  void signOut();
                }}
                className="flex-1 rounded-lg bg-amber-600 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 transition"
              >
                {t('logOut')}
              </button>
              <button
                type="button"
                onClick={() => setConfirmLogout(false)}
                className="rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setConfirmDelete(false)}
        >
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
                type="button"
                onClick={() => void handleDeleteAccount()}
                disabled={deleting}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-red-600 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                {deleting ? 'Deleting…' : 'Yes, delete everything'}
              </button>
              <button
                type="button"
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
