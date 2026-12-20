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
    mySavedPostIds().then((ids)
