import { useState, useEffect, type FormEvent } from 'react';
import { MapPin, Plus, Loader2, X, CheckCircle2, Flag, LifeBuoy, AlertTriangle, HandHeart, BadgeCheck } from 'lucide-react';
import Avatar from '@/components/Avatar';
import ReportModal from '@/components/ReportModal';
import { useI18n } from '@/lib/i18n';
import { getVerifiedHelperIds } from '@/lib/notifications';
import { useHelpRequests, createHelpRequest, closeHelpRequest, setHelpRequestUrgent, toggleIHelped, myHelpedRequestIds, hiddenHelpRequestIds } from '@/lib/help';
import type { HelpRequest, HelpCategory } from '@/lib/help';

const CATEGORY_CHIPS: { key: HelpCategory | 'all'; label: string; emoji: string }[] = [
  { key: 'all', label: 'All', emoji: '🤝' },
  { key: 'blood', label: 'Blood Donor', emoji: '🩸' },
  { key: 'lost', label: 'Lost & Found', emoji: '🔎' },
  { key: 'urgent', label: 'Urgent Help', emoji: '⚡' },
];

interface LocalHelpProps {
  currentUserId: string;
  onToast: (msg: string) => void;
}

export default function LocalHelp({ currentUserId, onToast }: LocalHelpProps) {
  const { t } = useI18n();
  const [cityFilter, setCityFilter] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<HelpCategory | 'all'>('all');
  const [citySearch, setCitySearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'urgent' | 'open' | 'done'>('all');
  const { requests, loading, reload } = useHelpRequests(null, categoryFilter);
  const [showComposer, setShowComposer] = useState(false);
  const [reporting, setReporting] = useState<HelpRequest | null>(null);
  const [helpedIds, setHelpedIds] = useState<Set<string>>(new Set());
  const [verifiedIds, setVerifiedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    myHelpedRequestIds(currentUserId).then(setHelpedIds).catch(() => setHelpedIds(new Set()));
    getVerifiedHelperIds().then(setVerifiedIds).catch(() => setVerifiedIds(new Set()));
  }, [currentUserId, reload]);

  const cities = [...new Set(requests.map((r) => r.city))].sort();
  const matchedCities = citySearch.trim()
    ? cities.filter((c) => c.toLowerCase().includes(citySearch.trim().toLowerCase()))
    : cities;
  const afterStatus = requests.filter((r) => {
    if (statusFilter === 'urgent') return r.urgent && r.status === 'open';
    if (statusFilter === 'open') return r.status === 'open' && !r.urgent;
    if (statusFilter === 'done') return r.status === 'closed';
    return true;
  });
  const visible = cityFilter
    ? afterStatus.filter((r) => r.city.toLowerCase() === cityFilter.toLowerCase())
    : afterStatus;

  async function handleToggleStatus(r: HelpRequest) {
    try {
      await closeHelpRequest(r.id, r.status === 'open');
      await reload();
      onToast(r.status === 'open' ? 'Request marked as done' : 'Request reopened');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update the request.');
    }
  }

  async function handleToggleUrgent(r: HelpRequest) {
    try {
      await setHelpRequestUrgent(r.id, !r.urgent);
      await reload();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update the request.');
    }
  }

  async function handleIHelped(r: HelpRequest) {
    const wasHelped = helpedIds.has(r.id);
    setHelpedIds((prev) => {
      const next = new Set(prev);
      if (wasHelped) next.delete(r.id);
      else next.add(r.id);
      return next;
    });
    try {
      await toggleIHelped(r.id, currentUserId, wasHelped);
      if (!wasHelped) onToast(t('respondedToHelp'));
      getVerifiedHelperIds().then(setVerifiedIds).catch(() => {});
    } catch {
      setHelpedIds((prev) => {
        const next = new Set(prev);
        if (wasHelped) next.add(r.id);
        else next.delete(r.id);
        return next;
      });
      onToast('Could not save. Try again.');
    }
  }

  return (
    <div className="pb-20">
      <div className="bg-white border-b border-slate-100 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-teal-50 flex items-center justify-center shrink-0">
              <LifeBuoy className="w-4.5 h-4.5 text-teal-700" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-teal-900 leading-tight">{t('localHelp')}</h2>
              <p className="text-[11px] text-slate-400 truncate">{t('localHelpSub')}</p>
            </div>
          </div>
          <button
            onClick={() => setShowComposer(true)}
            className="flex items-center gap-1.5 rounded-full bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-teal-700/25 transition active:scale-[0.98] hover:bg-teal-800 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            {t('askForHelp')}
          </button>
        </div>

        <div className="flex gap-2 overflow-x-auto scrollbar-hide mt-3 pb-0.5">
          {CATEGORY_CHIPS.map(({ key, label, emoji }) => (
            <button
              key={key}
              onClick={() => setCategoryFilter(key)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                categoryFilter === key
                  ? 'bg-teal-700 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {emoji} {label}
            </button>
          ))}
        </div>

        <div className="flex gap-2 overflow-x-auto scrollbar-hide mt-3 pb-0.5">
          {([
            { key: 'all', label: t('allMoods') },
            { key: 'urgent', label: `⚡ ${t('filterUrgent')}` },
            { key: 'open', label: t('filterOpen') },
            { key: 'done', label: t('filterDone') },
          ] as const).map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setStatusFilter(key)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                statusFilter === key
                  ? key === 'urgent'
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'bg-teal-700 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-3">
          <input
            type="text"
            value={citySearch}
            onChange={(e) => setCitySearch(e.target.value)}
            placeholder={t('allCities')}
            maxLength={60}
            className="w-full rounded-full bg-slate-100 px-4 py-2 text-xs outline-none focus:ring-2 focus:ring-teal-200 focus:bg-white transition placeholder:text-slate-400"
          />
          {matchedCities.length > 0 && (
            <div className="flex gap-2 overflow-x-auto scrollbar-hide mt-2 pb-0.5">
              <button
                onClick={() => setCityFilter(null)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  cityFilter === null ? 'bg-teal-700 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t('allCities')}
              </button>
              {matchedCities.map((c) => (
                <button
                  key={c}
                  onClick={() => setCityFilter(cityFilter === c ? null : c)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    cityFilter === c ? 'bg-teal-700 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  <MapPin className="w-3 h-3 inline-block mr-1 -mt-0.5" />
                  {c}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-7 h-7 text-teal-600 animate-spin" />
        </div>
      ) : visible.length === 0 ? (
        <div className="text-center py-20 px-6">
          <p className="text-4xl mb-3">🤝</p>
          <p className="text-base font-semibold text-teal-900">
            {cityFilter ? t('noHelpInCity') : t('noHelpRequests')}
          </p>
          <p className="text-sm text-slate-500 mt-1">{t('beFirstHelp')}</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {visible.map((r) => {
            const isMine = r.user_id === currentUserId;
            return (
              <article key={r.id} className="bg-white px-4 py-4">
                <div className="flex items-start gap-3">
                  <Avatar name={r.profile?.username ?? '?'} color={r.profile?.avatar_color ?? 'from-teal-600 to-teal-800'} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-teal-900 truncate">{r.profile?.display_name || r.profile?.username || 'Unknown'}</p>
                      {r.category === 'blood' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-bold text-red-700">
                          🩸 Blood Donor
                        </span>
                      )}
                      {r.category === 'lost' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                          🔎 Lost & Found
                        </span>
                      )}
                      {verifiedIds.has(r.user_id) && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <BadgeCheck className="w-3 h-3" />
                          {t('verifiedHelper')}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                        <MapPin className="w-2.5 h-2.5" />
                        {r.city}
                      </span>
                      {r.urgent && r.status === 'open' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-bold text-red-700 animate-pulse">
                          <AlertTriangle className="w-2.5 h-2.5" />
                          {t('urgent')}
                        </span>
                      )}
                      {r.status === 'closed' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          {t('done')}
                        </span>
                      )}
                    </div>
                    <h3 className={`text-sm font-bold text-teal-900 mt-1.5 leading-snug ${r.status === 'closed' ? 'line-through opacity-60' : ''}`}>
                      {r.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed whitespace-pre-wrap break-words">{r.description}</p>
                    {r.contact_note && (
                      <p className="text-xs text-slate-500 mt-2 rounded-lg bg-slate-50 border border-slate-100 px-3 py-2">
                        <span className="font-semibold text-slate-600">Contact: </span>
                        {r.contact_note}
                      </p>
                    )}
                    <div className="flex items-center gap-3 mt-2.5">
                      {isMine && r.status === 'open' && (
                        <button
                          onClick={() => handleToggleStatus(r)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 transition"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {r.urgent ? t('markDone') : t('markDone')}
                        </button>
                      )}
                      {!isMine && r.status === 'open' && (
                        <button
                          onClick={() => handleIHelped(r)}
                          className={`inline-flex items-center gap-1 text-xs font-semibold transition ${
                            helpedIds.has(r.id) ? 'text-emerald-700' : 'text-teal-700 hover:text-teal-800'
                          }`}
                        >
                          <HandHeart className={`w-3.5 h-3.5 ${helpedIds.has(r.id) ? 'fill-emerald-100' : ''}`} />
                          {helpedIds.has(r.id) ? t('helped') : t('iHelped')}
                        </button>
                      )}
                      {isMine && r.status === 'open' && (
                        <button
                          onClick={() => handleToggleUrgent(r)}
                          className={`inline-flex items-center gap-1 text-xs font-semibold transition ${
                            r.urgent ? 'text-red-600' : 'text-slate-400 hover:text-red-600'
                          }`}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {t('urgent')}
                        </button>
                      )}
                      <button
                        onClick={() => setReporting(r)}
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-amber-700 transition"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        {t('report')}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {showComposer && (
        <HelpComposer
          onClose={() => setShowComposer(false)}
          onPosted={async () => {
            setShowComposer(false);
            await reload();
            onToast(t('helpPosted'));
          }}
          onToast={onToast}
        />
      )}

      {reporting && (
        <ReportModal
          title="this help request"
          onSubmit={async (reason, details) => {
            const { reportHelpRequest } = await import('@/lib/help');
            await reportHelpRequest(reporting.id, reason, details);
          }}
          onClose={() => setReporting(null)}
          onDone={(msg) => {
            setReporting(null);
            onToast(msg);
          }}
        />
      )}
    </div>
  );
}

function HelpComposer({ onClose, onPosted, onToast }: { onClose: () => void; onPosted: () => void; onToast: (msg: string) => void }) {
  const { t } = useI18n();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [contactNote, setContactNote] = useState('');
  const [urgent, setUrgent] = useState(false);
  const [category, setCategory] = useState<HelpCategory>('general');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await createHelpRequest({ title, description, city, contactNote, urgent, category });
      await onPosted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post the request.');
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" onClick={onClose}>
      <div
        className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl p-6 pb-8 sm:pb-6 animate-slide-up max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-teal-900">{t('askForHelp')}</h2>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-100 transition" aria-label="Close">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            placeholder={t('whatNeed')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={80}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
          />
          <textarea
            placeholder={t('describeNeed')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            rows={4}
            maxLength={500}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none resize-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
          />
          <input
            type="text"
            placeholder={t('yourCity')}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            required
            maxLength={60}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
          />
          <div>
            <p className="text-xs font-medium text-slate-500 mb-2">Category</p>
            <div className="grid grid-cols-2 gap-2">
              {([
                { key: 'general', label: '🤝 General Help' },
                { key: 'blood', label: '🩸 Blood Donor' },
                { key: 'lost', label: '🔎 Lost & Found' },
                { key: 'urgent', label: '⚡ Urgent Help' },
              ] as const).map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  className={`rounded-xl px-3 py-2.5 text-xs font-semibold border-2 transition ${
                    category === key
                      ? 'border-teal-600 bg-teal-50 text-teal-800'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <input
            type="text"
            placeholder={t('howReach')}
            value={contactNote}
            onChange={(e) => setContactNote(e.target.value)}
            maxLength={120}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
          />
          <button
            type="button"
            onClick={() => setUrgent((v) => !v)}
            className={`w-full flex items-center justify-between rounded-xl border-2 px-4 py-3 text-sm font-semibold transition ${
              urgent ? 'border-red-300 bg-red-50 text-red-700' : 'border-slate-200 bg-white text-slate-500'
            }`}
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className={`w-4 h-4 ${urgent ? 'text-red-600' : 'text-slate-400'}`} />
              {t('urgent')}
            </span>
            <span
              className={`relative inline-block h-5 w-9 rounded-full transition ${urgent ? 'bg-red-500' : 'bg-slate-300'}`}
            >
              <span
                className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${urgent ? 'left-[18px]' : 'left-0.5'}`}
              />
            </span>
          </button>

          {error && <p className="text-xs text-amber-800">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-md shadow-teal-700/25 transition active:scale-[0.98] hover:bg-teal-800 disabled:opacity-60"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {t('postRequest')}
          </button>
        </form>
      </div>
    </div>
  );
}
