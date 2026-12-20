import { useState } from 'react';
import { Loader2, Check, X, Trash2, ChevronDown, Share2, Lock } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  setSansthaMemberStatus,
  setSansthaMemberRole,
  removeSansthaMember,
  useSansthaMembers,
  type MemberRole,
} from '@/lib/groups';
import type { Sanstha } from '@/lib/types';
import Avatar from '@/components/Avatar';

export default function SansthaMembersPanel({ sanstha, onToast }: { sanstha: Sanstha; onToast: (m: string) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { members, loading, reload } = useSansthaMembers(open ? sanstha.id : null);
  const [busyId, setBusyId] = useState<string | null>(null);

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
    const message = `Join the community "${sanstha.name}" on SnapManch! Invite code: ${sanstha.invite_code ?? ''}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  }

  const pending = members.filter((m) => m.status === 'pending');
  const approved = members.filter((m) => m.status === 'approved');

  return (
    <li className="rounded-2xl border border-slate-100 bg-white px-3 py-2.5">
      <div className="flex items-center gap-3">
        <Avatar name={sanstha.name} color={sanstha.color} size="md" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-teal-900 truncate">
            {sanstha.emoji} {sanstha.name}
            {sanstha.is_private && <Lock className="inline w-3 h-3 ml-1 text-amber-600" />}
          </p>
          <p className="text-xs text-slate-400 truncate">
            {[sanstha.category, sanstha.city, sanstha.is_private ? `${t('inviteCode')}: ${sanstha.invite_code}` : null].filter(Boolean).join(' · ')}
          </p>
        </div>
        {sanstha.is_private && (
          <button onClick={shareCode} aria-label={t('shareCode')} className="p-2 rounded-full text-emerald-700 hover:bg-emerald-50 transition">
            <Share2 className="w-4 h-4" />
          </button>
        )}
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
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700 mb-1.5">{t('requests')}</p>
                {pending.length === 0 ? (
                  <p className="text-xs text-slate-400">—</p>
                ) : (
                  <ul className="space-y-1.5">
                    {pending.map((m) => (
                      <li key={m.user_id} className="flex items-center gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2">
                        <Avatar name={m.profile?.username ?? '?'} color={m.profile?.avatar_color ?? 'from-teal-600 to-teal-800'} size="sm" />
                        <span className="flex-1 min-w-0 truncate text-xs font-semibold text-teal-900">
                          {m.profile?.display_name || m.profile?.username || 'User'}
                        </span>
                        <button
                          onClick={() => act(m.user_id, () => setSansthaMemberStatus(sanstha.id, m.user_id, 'approved'))}
                          disabled={busyId === m.user_id}
                          aria-label={t('approve')}
                          className="p-1.5 rounded-full bg-teal-700 text-white disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => act(m.user_id, () => setSansthaMemberStatus(sanstha.id, m.user_id, 'declined'))}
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
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">{t('members')}</p>
                <ul className="space-y-1.5">
                  {approved.map((m) => (
                    <li key={m.user_id} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2">
                      <Avatar name={m.profile?.username ?? '?'} color={m.profile?.avatar_color ?? 'from-teal-600 to-teal-800'} size="sm" />
                      <span className="flex-1 min-w-0 truncate text-xs font-semibold text-teal-900">
                        {m.profile?.display_name || m.profile?.username || 'User'}
                      </span>
                      <select
                        value={m.role}
                        onChange={(e) => act(m.user_id, () => setSansthaMemberRole(sanstha.id, m.user_id, e.target.value as MemberRole))}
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
                        onClick={() => act(m.user_id, () => removeSansthaMember(sanstha.id, m.user_id))}
                        disabled={busyId === m.user_id}
                        aria-label={t('removeMember')}
                        className="p-1.5 rounded-full text-red-500 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
