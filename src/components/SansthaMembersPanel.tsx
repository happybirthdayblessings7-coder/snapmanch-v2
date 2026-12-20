import { useState } from 'react';
import {
  Loader2,
  Check,
  X,
  Trash2,
  ChevronDown,
  Share2,
  Lock,
  Globe,
  Copy,
  UserPlus,
  Clock,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  setSansthaMemberStatus,
  setSansthaMemberRole,
  removeSansthaMember,
  useSansthaMembers,
  type MemberRole,
} from '@/lib/groups';
import type { Sanstha } from '@/lib/types';
import Avatar from '@/components/Avatar';

export default function SansthaMembersPanel({
  sanstha,
  onToast,
}: {
  sanstha: Sanstha;
  onToast: (m: string) => void;
}) {
  const { t } = useI18n();
  const { session } = useAuth();
  const currentUserId = session?.user.id ?? '';
  const isOwner = sanstha.created_by === currentUserId;

  const [open, setOpen] = useState(false);
  const [isPrivate, setIsPrivate] = useState(!!sanstha.is_private);
  const [togglingPrivacy, setTogglingPrivacy] = useState(false);
  const [joining, setJoining] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const { members, loading, reload } = useSansthaMembers(open ? sanstha.id : null);

  const myMembership = members.find((m) => m.user_id === currentUserId);
  const isAdmin = isOwner || myMembership?.role === 'admin';

  async function act(userId: string, fn: () => Promise<void>) {
    setBusyId(userId);
    try {
      await fn();
      await reload();
    } catch {
      onToast('Action failed');
    } finally {
      setBusyId(null);
    }
  }

  function shareCode() {
    const inviteUrl = `${window.location.origin}/?join=${sanstha.invite_code ?? ''}`;
    const message = `Join the community "${sanstha.name}" on SnapManch!${
      sanstha.invite_code ? `\nInvite code: ${sanstha.invite_code}` : ''
    }\n${inviteUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  }

  async function copyInviteCode() {
    if (!sanstha.invite_code) return;
    try {
      await navigator.clipboard.writeText(sanstha.invite_code);
      onToast(`Invite code copied: ${sanstha.invite_code}`);
    } catch {
      onToast('Could not copy code');
    }
  }

  async function togglePrivacy() {
    setTogglingPrivacy(true);
    try {
      const next = !isPrivate;
      const { error } = await supabase
        .from('sansthas')
        .update({ is_private: next })
        .eq('id', sanstha.id);
      if (error) throw error;
      setIsPrivate(next);
      onToast(next ? 'Community is now Private' : 'Community is now Public');
    } catch {
      onToast('Could not update privacy');
    } finally {
      setTogglingPrivacy(false);
    }
  }

  async function handleJoinRequest() {
    if (!currentUserId) return;
    setJoining(true);
    try {
      const status = isPrivate ? 'pending' : 'approved';
      const { error } = await supabase.from('sanstha_members').insert({
        sanstha_id: sanstha.id,
        user_id: currentUserId,
        role: 'member',
        status,
      });
      if (error) throw error;
      await reload();
      onToast(isPrivate ? 'Join request sent! Waiting for admin approval.' : 'Joined community!');
    } catch {
      onToast('Could not join community');
    } finally {
      setJoining(false);
    }
  }

  const pending = members.filter((m) => m.status === 'pending');
  const approved = members.filter((m) => m.status === 'approved');

  return (
    <li className="rounded-2xl border border-slate-100 bg-white px-3 py-2.5">
      <div className="flex items-center gap-3">
        <Avatar name={sanstha.name} color={sanstha.color} size="md" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-teal-900 truncate flex items-center gap-1">
            <span>
              {sanstha.emoji} {sanstha.name}
            </span>
            {isPrivate ? (
              <Lock className="inline w-3 h-3 text-amber-600 shrink-0" />
            ) : (
              <Globe className="inline w-3 h-3 text-emerald-600 shrink-0" />
            )}
          </p>
          <p className="text-xs text-slate-400 truncate">
            {[
              sanstha.category,
              sanstha.city,
              sanstha.invite_code ? `${t('inviteCode')}: ${sanstha.invite_code}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>

        {sanstha.invite_code && (
          <button
            onClick={copyInviteCode}
            aria-label="Copy invite code"
            title="Copy invite code"
            className="p-2 rounded-full text-teal-700 hover:bg-teal-50 transition"
          >
            <Copy className="w-4 h-4" />
          </button>
        )}

        <button
          onClick={shareCode}
          aria-label={t('shareCode')}
          title={t('shareCode')}
          className="p-2 rounded-full text-emerald-700 hover:bg-emerald-50 transition"
        >
          <Share2 className="w-4 h-4" />
        </button>

        <button
          onClick={() => setOpen((v) => !v)}
          aria-label={t('members')}
          className="p-2 rounded-full text-slate-500 hover:bg-slate-100 transition"
        >
          <ChevronDown className={`w-4 h-4 transition ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open && (
        <div className="mt-3 pt-3 border-t border-slate-100 space-y-3">
          {loading ? (
            <div className="flex justify-center py-2">
              <Loader2 className="w-5 h-5 text-teal-600 animate-spin" />
            </div>
          ) : (
            <>
              {/* Non-member Join / Request Action */}
              {!isOwner && !myMembership && (
                <button
                  onClick={handleJoinRequest}
                  disabled={joining}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 transition disabled:opacity-60"
                >
                  {joining ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  {isPrivate ? 'Request to Join' : 'Join Community'}
                </button>
              )}

              {/* Pending status for current user */}
              {!isOwner && myMembership?.status === 'pending' && (
                <div className="flex items-center justify-center gap-2 rounded-xl bg-amber-50 border border-amber-200 py-2.5 text-xs font-semibold text-amber-800">
                  <Clock className="w-4 h-4" />
                  Join request pending admin approval
                </div>
              )}

              {/* Owner / Admin Privacy Toggle */}
              {isAdmin && (
                <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-3 py-2">
                  <div>
                    <p className="text-xs font-bold text-teal-900">
                      {isPrivate ? 'Private Community' : 'Public Community'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {isPrivate ? 'Members need approval to join' : 'Anyone can join directly'}
                    </p>
                  </div>
                  <button
                    onClick={togglePrivacy}
                    disabled={togglingPrivacy}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                      isPrivate
                        ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                        : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                    }`}
                  >
                    {togglingPrivacy ? '...' : isPrivate ? 'Make Public' : 'Make Private'}
                  </button>
                </div>
              )}

              {/* Pending Requests (Admin only) */}
              {isAdmin && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700 mb-1.5">
                    {t('requests')} ({pending.length})
                  </p>
                  {pending.length === 0 ? (
                    <p className="text-xs text-slate-400">No pending requests</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {pending.map((m) => (
                        <li
                          key={m.user_id}
                          className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2"
                        >
                          <Avatar
                            name={m.profile?.username ?? '?'}
                            color={m.profile?.avatar_color ?? 'from-teal-600 to-teal-800'}
                            size="sm"
                          />
                          <span className="flex-1 min-w-0 truncate text-xs font-semibold text-teal-900">
                            {m.profile?.display_name || m.profile?.username || 'User'}
                          </span>
                          <button
                            onClick={() =>
                              act(m.user_id, () =>
                                setSansthaMemberStatus(sanstha.id, m.user_id, 'approved')
                              )
                            }
                            disabled={busyId === m.user_id}
                            aria-label={t('approve')}
                            className="p-1.5 rounded-full bg-teal-700 text-white disabled:opacity-50"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() =>
                              act(m.user_id, () =>
                                setSansthaMemberStatus(sanstha.id, m.user_id, 'declined')
                              )
                            }
                            disabled={busyId === m.user_id}
                            aria-label={t('decline')}
                            className="p-1.5 rounded-full bg-slate-200 text-slate-600 disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Members List */}
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
                  {t('members')} ({approved.length})
                </p>
                <ul className="space-y-1.5">
                  {approved.map((m) => (
                    <li
                      key={m.user_id}
                      className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2"
                    >
                      <Avatar
                        name={m.profile?.username ?? '?'}
                        color={m.profile?.avatar_color ?? 'from-teal-600 to-teal-800'}
                        size="sm"
                      />
                      <span className="flex-1 min-w-0 truncate text-xs font-semibold text-teal-900">
                        {m.profile?.display_name || m.profile?.username || 'User'}
                      </span>
                      {isAdmin ? (
                        <>
                          <select
                            value={m.role}
                            onChange={(e) =>
                              act(m.user_id, () =>
                                setSansthaMemberRole(
                                  sanstha.id,
                                  m.user_id,
                                  e.target.value as MemberRole
                                )
                              )
                            }
                            disabled={busyId === m.user_id}
                            aria-label="Role"
                            className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-semibold text-teal-900 outline-none"
                          >
                            <option value="admin">{t('roleAdmin')}</option>
                            <option value="moderator">{t('roleModerator')}</option>
                            <option value="editor">{t('roleEditor')}</option>
                            <option value="member">{t('roleMember')}</option>
                          </select>
                          <button
                            onClick={() =>
                              act(m.user_id, () => removeSansthaMember(sanstha.id, m.user_id))
                            }
                            disabled={busyId === m.user_id}
                            aria-label={t('removeMember')}
                            className="p-1.5 rounded-full text-red-500 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-100">
                          {m.role}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      )}
    </li>
  );
}
