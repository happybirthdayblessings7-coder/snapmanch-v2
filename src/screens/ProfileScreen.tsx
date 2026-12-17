import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { Loader2, LogOut, Grid3X3, Camera, Check, X, AlertTriangle, UserPlus, UserCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { useFollow } from '@/lib/follows';
import { attachPostRelations, type PostRow } from '@/lib/posts';
import Avatar from '@/components/Avatar';
import PostModal from '@/components/PostModal';
import type { Post, Profile as ProfileType, Sanstha } from '@/lib/types';

interface ProfileScreenProps {
  viewingUserId: string | null;
  onToast: (msg: string) => void;
  onDeleted?: () => void;
}

export default function ProfileScreen({ viewingUserId, onToast }: ProfileScreenProps) {
  const { session, profile: myProfile, refreshProfile, signOut } = useAuth();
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
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [openPost, setOpenPost] = useState<Post | null>(null);

  const { following, counts, toggle: toggleFollow, busy: followBusy } = useFollow(isMe ? null : targetId, currentUserId);

  const load = useCallback(async () => {
    if (!session?.user) return;
    setLoading(true);
    const [profileRes, postsRes, sansthaRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', targetId).maybeSingle(),
      supabase
        .from('posts')
        .select(
          `id, user_id, image_url, caption, sanstha_id, created_at,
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
  }, [profile]);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: displayName.trim() || profile?.username, bio: bio.trim() })
      .eq('id', currentUserId);
    setSaving(false);
    if (!error) {
      await refreshProfile();
      setEditing(false);
      onToast('Profile updated');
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

  const totalLikes = posts.reduce((sum, p) => sum + (p.post_likes?.length ?? 0), 0);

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
              <p className="text-[11px] text-slate-500">posts</p>
            </div>
            <div>
              <p className="text-lg font-bold text-teal-900">{counts.followers}</p>
              <p className="text-[11px] text-slate-500">followers</p>
            </div>
            <div>
              <p className="text-lg font-bold text-teal-900">{counts.following}</p>
              <p className="text-[11px] text-slate-500">following</p>
            </div>
          </div>
        </div>

        {!editing ? (
          <div className="mt-4">
            <p className="font-bold text-teal-900">{profile?.display_name || profile?.username}</p>
            <p className="text-sm text-slate-500">@{profile?.username}</p>
            {profile?.bio && <p className="text-sm text-slate-700 mt-2 leading-relaxed">{profile.bio}</p>}
            <div className="flex gap-2 mt-4">
              {isMe ? (
                <>
                  <button
                    onClick={() => setEditing(true)}
                    className="flex-1 rounded-lg bg-slate-100 py-2 text-sm font-semibold text-teal-900 hover:bg-slate-200 transition"
                  >
                    Edit profile
                  </button>
                  <button
                    onClick={() => signOut()}
                    className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-amber-700 hover:bg-amber-50 transition flex items-center gap-1.5"
                  >
                    <LogOut className="w-4 h-4" />
                    Log out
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
                  {following ? 'Following' : 'Follow'}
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
              placeholder="Display name"
              maxLength={40}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
            />
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell people about yourself..."
              rows={2}
              maxLength={160}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none resize-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 py-2 text-sm font-semibold text-white shadow-md shadow-teal-700/25 transition hover:bg-teal-800 disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                Save
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition flex items-center gap-1.5"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
            </div>

            <div className="pt-4 mt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="w-full rounded-lg border border-red-200 bg-red-50 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100 transition"
              >
                Delete Account
              </button>
              <p className="text-[11px] text-slate-400 mt-1.5 text-center">
                Permanently removes your profile, posts, stories, and communities.
              </p>
            </div>
          </form>
        )}
      </div>

      {mySansthas.length > 0 && (
        <div className="px-4 py-3 border-t border-slate-100">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2.5">My Communities</p>
          <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
            {mySansthas.map((s) => (
              <div key={s.id} className="flex flex-col items-center gap-1 shrink-0 w-16">
                <Avatar name={s.name} color={s.color} size="lg" />
                <span className="text-[11px] text-slate-600 truncate w-full text-center">
                  {s.emoji} {s.name}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-slate-100 mt-2">
        <div className="flex items-center justify-center gap-2 py-3 border-b border-slate-100">
          <Grid3X3 className="w-4 h-4 text-teal-900" />
          <span className="text-xs font-semibold text-teal-900 uppercase tracking-wide">
            {isMe ? 'My Posts' : 'Posts'}
          </span>
        </div>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 text-teal-600 animate-spin" />
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-14 px-6">
            <Camera className="w-10 h-10 text-slate-300 mx-auto mb-3" strokeWidth={1.2} />
            <p className="text-sm font-semibold text-teal-900">
              {isMe ? 'No posts yet' : 'No posts yet'}
            </p>
            {isMe && <p className="text-sm text-slate-500 mt-1">Tap the + button to share your first snap.</p>}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-[2px] p-[2px]">
            {posts.map((p) => (
              <button
                key={p.id}
                onClick={() => setOpenPost(p)}
                className="relative aspect-square bg-slate-100 group overflow-hidden text-left"
                aria-label="Open post"
              >
                {p.image_url ? (
                  <img src={p.image_url} alt={p.caption ?? 'Post'} className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-teal-50 to-amber-50 p-2">
                    <span className="text-[10px] text-teal-900 line-clamp-6 leading-snug text-center">{p.caption}</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1 text-white text-xs font-semibold">
                  <span>♥ {p.post_likes?.length ?? 0}</span>
                  <span>💬 {p.comments?.[0]?.count ?? 0}</span>
                </div>
              </button>
            ))}
          </div>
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
