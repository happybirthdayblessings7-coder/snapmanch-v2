import { useState, type FormEvent } from 'react';
import {
  Loader2,
  Plus,
  Share2,
  Copy,
  Users,
  UserPlus,
  Check,
  X,
  Trash2,
  ChevronDown,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/lib/i18n';
import {
  createFamilyGroup,
  joinFamilyGroupByCode,
  setMemberStatus,
  setMemberRole,
  removeGroupMember,
  useMyFamilyGroups,
  useGroupMembers,
  type FamilyGroup,
  type MemberRole,
  type MemberStatus,
} from '@/lib/groups';
import Avatar from '@/components/Avatar';

function shareCode(
  code: string,
  name: string,
  onToast: (m: string) => void,
  codeCopiedMsg: string
) {
  const message = `Join our family group "${name}" on SnapManch! Invite code: ${code}`;
  const url = `https://wa.me/?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener');
  navigator.clipboard?.writeText(code).catch(() => {});
  onToast(codeCopiedMsg);
}

function roleBadgeStyle(role: MemberRole) {
  if (role === 'admin') return 'bg-teal-100 text-teal-800 border-teal-200';
  if (role === 'moderator') return 'bg-amber-100 text-amber-800 border-amber-200';
  if (role === 'editor') return 'bg-blue-100 text-blue-800 border-blue-200';
  return 'bg-slate-100 text-slate-600 border-slate-200';
}

function MemberList({
  groupId,
  canManage,
  onToast,
}: {
  groupId: string;
  canManage: boolean;
  onToast: (m: string) => void;
}) {
  const { t } = useI18n();
  const { members, loading, reload } = useGroupMembers(groupId);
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

  const pending = members.filter((m) => m.status === 'pending');
  const approved = members.filter((m) => m.status === 'approved');

  if (loading) {
    return (
      <div className="flex justify-center py-4">
        <Loader2 className="w-5 h-5 text-teal-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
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
                {canManage ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        act(m.user_id, () => setMemberStatus(groupId, m.user_id, 'approved'))
                      }
                      disabled={busyId === m.user_id}
                      aria-label={t('approve')}
                      className="p-1.5 rounded-full bg-teal-700 text-white disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        act(m.user_id, () => setMemberStatus(groupId, m.user_id, 'declined'))
                      }
                      disabled={busyId === m.user_id}
                      aria-label={t('decline')}
                      className="p-1.5 rounded-full bg-slate-200 text-slate-600 disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <span className="text-[11px] font-semibold text-amber-700">
                    {t('joinRequested')}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-1.5">
          {t('members')} ({approved.length})
        </p>
        <ul className="space-y-1.5">
          {approved.map((m) => (
            <li
              key={m.user_id}
              className="flex items-center gap-2 rounded-xl bg-slate-50 border border-slate-100 px-3 py-2"
            >
              <Avatar
                name={m.profile?.username ?? '?'}
                color={m.profile?.avatar_color ?? 'from-teal-600 to-teal-800'}
                size="sm"
              />
              <span className="flex-1 min-w-0 truncate text-xs font-semibold text-teal-900">
                {m.profile?.display_name || m.profile?.username || 'User'}
              </span>
              {canManage ? (
                <>
                  <select
                    value={m.role}
                    onChange={(e) =>
                      act(m.user_id, () =>
                        setMemberRole(groupId, m.user_id, e.target.value as MemberRole)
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
                    type="button"
                    onClick={() => act(m.user_id, () => removeGroupMember(groupId, m.user_id))}
                    disabled={busyId === m.user_id}
                    aria-label={t('removeMember')}
                    className="p-1.5 rounded-full text-red-500 hover:bg-red-50 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              ) : (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${roleBadgeStyle(
                    m.role
                  )}`}
                >
                  {m.role}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function GroupCard({
  group,
  myRole,
  onToast,
}: {
  group: FamilyGroup;
  myRole: { role: MemberRole; status: MemberStatus };
  onToast: (m: string) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { members } = useGroupMembers(group.id);
  const canManage = myRole.role === 'admin' || myRole.role === 'moderator';
  const pendingCount = members.filter((m) => m.status === 'pending').length;

  function handleCopyCode() {
    navigator.clipboard?.writeText(group.invite_code).catch(() => {});
    setCopied(true);
    onToast(t('codeCopied'));
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3">
        <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-teal-600 to-teal-800 flex items-center justify-center shrink-0">
          <Users className="w-5 h-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="text-sm font-bold text-teal-900 truncate">{group.name}</p>
            <span
              className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-bold uppercase ${roleBadgeStyle(
                myRole.role
              )}`}
            >
              {myRole.role === 'admin' && <ShieldCheck className="w-2.5 h-2.5" />}
              {myRole.role === 'admin' ? 'Owner / Admin' : myRole.role}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <p className="text-[11px] text-slate-400 font-mono">
              {t('inviteCode')}: {group.invite_code}
            </p>
            {canManage && pendingCount > 0 && (
              <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                {pendingCount} pending
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={handleCopyCode}
          aria-label="Copy invite code"
          className="p-2 rounded-full text-slate-600 hover:bg-slate-100 transition"
        >
          {copied ? <Check className="w-4 h-4 text-teal-700" /> : <Copy className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={() => shareCode(group.invite_code, group.name, onToast, t('codeCopied'))}
          aria-label={t('shareCode')}
          className="p-2 rounded-full text-emerald-700 hover:bg-emerald-50 transition"
        >
          <Share2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={t('members')}
          className="p-2 rounded-full text-slate-500 hover:bg-slate-100 transition"
        >
          <ChevronDown className={`w-4 h-4 transition ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>
      {open && (
        <div className="px-4 pb-4 border-t border-slate-100 pt-3">
          <MemberList groupId={group.id} canManage={canManage} onToast={onToast} />
        </div>
      )}
    </div>
  );
}

export default function FamilyGroupsPanel({ onToast }: { onToast: (m: string) => void }) {
  const { t } = useI18n();
  const { session } = useAuth();
  const { groups, myRoles, reload } = useMyFamilyGroups(session?.user.id ?? null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joinMsg, setJoinMsg] = useState<string | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n || creating) return;
    setCreating(true);
    const group = await createFamilyGroup(n);
    setCreating(false);
    if (group) {
      setName('');
      onToast(t('groupCreated'));
      await reload();
    } else {
      onToast('Could not create the group');
    }
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    const c = code.trim();
    if (!c || joining) return;
    setJoining(true);
    const res = await joinFamilyGroupByCode(c);
    setJoining(false);
    if (res.ok) {
      setCode('');
      setJoinMsg(t('joinRequested'));
      await reload();
    } else {
      setJoinMsg(t('joinFailed'));
    }
  }

  return (
    <div className="space-y-4 px-4 pb-6">
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-teal-200 bg-teal-50/50 p-3.5 space-y-2.5"
      >
        <p className="text-sm font-bold text-teal-900 flex items-center gap-1.5">
          <Plus className="w-4 h-4 text-teal-700" />
          {t('createFamilyGroup')}
        </p>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('familyGroupName')}
          maxLength={40}
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
        />
        <button
          type="submit"
          disabled={!name.trim() || creating}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-2
