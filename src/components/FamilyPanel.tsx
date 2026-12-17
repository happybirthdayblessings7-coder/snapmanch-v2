import { useState } from 'react';
import { Loader2, Search, UserPlus, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useFamilyCircle } from '@/lib/family';
import { useI18n } from '@/lib/i18n';
import Avatar from '@/components/Avatar';
import type { PostAuthor } from '@/lib/types';

interface FamilyPanelProps {
  currentUserId: string;
  onToast: (msg: string) => void;
}

export default function FamilyPanel({ currentUserId, onToast }: FamilyPanelProps) {
  const { t } = useI18n();
  const { members, loading, reload, add, remove } = useFamilyCircle(currentUserId);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PostAuthor[]>([]);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function runSearch(q: string) {
    const clean = q.trim().replace(/[%_,()]/g, '');
    if (!clean) {
      setResults([]);
      return;
    }
    setSearching(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_color')
      .neq('id', currentUserId)
      .or(`username.ilike.%${clean}%,display_name.ilike.%${clean}%`)
      .limit(8);
    if (error) {
      console.error('Family search failed:', error.message);
      setResults([]);
    } else {
      setResults((data ?? []) as PostAuthor[]);
    }
    setSearching(false);
  }

  async function handleAdd(member: PostAuthor) {
    setBusyId(member.id);
    const ok = await add(member.id, member.display_name || member.username, onToast);
    if (ok) {
      onToast(`${member.display_name || member.username} ${t('familyAdded')}`);
      setResults((prev) => prev.filter((r) => r.id !== member.id));
      setQuery('');
    }
    setBusyId(null);
  }

  async function handleRemove(edgeId: string, name: string) {
    await remove(edgeId);
    onToast(`${name} ${t('familyRemoved')}`);
  }

  const memberIds = new Set(members.map((m) => m.member_id));

  return (
    <div className="px-4 py-4">
      <div className="relative mb-4">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="search"
          placeholder={t('searchFamily')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            runSearch(e.target.value);
          }}
          className="w-full rounded-full bg-slate-100 pl-10 pr-9 py-2.5 text-sm outline-none focus:ring-2 focus:ring-teal-200 focus:bg-white transition placeholder:text-slate-400"
        />
        {searching && (
          <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-teal-600 animate-spin" />
        )}
      </div>

      {results.length > 0 && (
        <ul className="rounded-2xl border border-slate-100 bg-slate-50 divide-y divide-slate-100 mb-5 overflow-hidden">
          {results.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-3 py-2.5">
              <Avatar name={r.username} color={r.avatar_color} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-teal-900 truncate">{r.display_name || r.username}</p>
                <p className="text-xs text-slate-400 truncate">@{r.username}</p>
              </div>
              {memberIds.has(r.id) ? (
                <span className="text-[11px] font-semibold text-emerald-700 px-2">{t('family')}</span>
              ) : (
                <button
                  onClick={() => handleAdd(r)}
                  disabled={busyId === r.id}
                  className="flex items-center gap-1 rounded-full bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
                >
                  {busyId === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <UserPlus className="w-3 h-3" />}
                  {t('add')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {loading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 text-teal-600 animate-spin" />
        </div>
      ) : members.length === 0 ? (
        <div className="text-center py-10 px-6">
          <p className="text-4xl mb-3">👨‍👩‍👧</p>
          <p className="text-sm font-semibold text-teal-900">{t('familyEmpty')}</p>
          <p className="text-sm text-slate-500 mt-1">{t('familyEmptyHint')}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white px-3 py-2.5">
              <Avatar name={m.profile?.username ?? '?'} color={m.profile?.avatar_color ?? 'from-teal-600 to-teal-800'} size="md" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-teal-900 truncate">
                  {m.profile?.display_name || m.profile?.username || 'Unknown'}
                </p>
                <p className="text-xs text-slate-400 truncate">@{m.profile?.username ?? '—'}</p>
              </div>
              <button
                onClick={() => handleRemove(m.id, m.profile?.display_name || m.profile?.username || '')}
                aria-label={t('remove')}
                className="p-2 rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
