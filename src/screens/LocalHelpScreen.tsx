import { useState, type FormEvent } from 'react';
import { MapPin, Plus, Loader2, X, CheckCircle2, Flag, LifeBuoy } from 'lucide-react';
import Avatar from '@/components/Avatar';
import ReportModal from '@/components/ReportModal';
import { useHelpRequests, createHelpRequest, closeHelpRequest } from '@/lib/help';
import type { HelpRequest } from '@/lib/help';

interface LocalHelpProps {
  currentUserId: string;
  onToast: (msg: string) => void;
}

export default function LocalHelp({ currentUserId, onToast }: LocalHelpProps) {
  const [cityFilter, setCityFilter] = useState<string | null>(null);
  const { requests, loading, reload } = useHelpRequests(cityFilter);
  const [showComposer, setShowComposer] = useState(false);
  const [reporting, setReporting] = useState<HelpRequest | null>(null);

  const cities = [...new Set(requests.map((r) => r.city))].sort();
  const visible = cityFilter ? requests.filter((r) => r.city.toLowerCase() === cityFilter.toLowerCase()) : requests;

  async function handleToggleStatus(r: HelpRequest) {
    try {
      await closeHelpRequest(r.id, r.status === 'open');
      await reload();
      onToast(r.status === 'open' ? 'Request marked as done' : 'Request reopened');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update the request.');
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
              <h2 className="text-sm font-bold text-teal-900 leading-tight">Local Help</h2>
              <p className="text-[11px] text-slate-400 truncate">Ask for or offer help in your city</p>
            </div>
          </div>
          <button
            onClick={() => setShowComposer(true)}
            className="flex items-center gap-1.5 rounded-full bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-teal-700/25 transition active:scale-[0.98] hover:bg-teal-800 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            Ask for help
          </button>
        </div>

        {cities.length > 0 && (
          <div className="flex gap-2 overflow-x-auto scrollbar-hide mt-3 pb-0.5">
            <button
              onClick={() => setCityFilter(null)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                cityFilter === null ? 'bg-teal-700 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              All cities
            </button>
            {cities.map((c) => (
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

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-7 h-7 text-teal-600 animate-spin" />
        </div>
      ) : visible.length === 0 ? (
        <div className="text-center py-20 px-6">
          <p className="text-4xl mb-3">🤝</p>
          <p className="text-base font-semibold text-teal-900">
            {cityFilter ? `No help requests in ${cityFilter} yet` : 'No help requests yet'}
          </p>
          <p className="text-sm text-slate-500 mt-1">Be the first to ask for or offer help nearby.</p>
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
                      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                        <MapPin className="w-2.5 h-2.5" />
                        {r.city}
                      </span>
                      {r.status === 'closed' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          Done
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
                          Mark as done
                        </button>
                      )}
                      <button
                        onClick={() => setReporting(r)}
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-amber-700 transition"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        Report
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
            onToast('Help request posted');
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
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [contactNote, setContactNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await createHelpRequest({ title, description, city, contactNote });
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
          <h2 className="text-lg font-bold text-teal-900">Ask for help</h2>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-100 transition" aria-label="Close">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            placeholder="What do you need? (short title)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={80}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
          />
          <textarea
            placeholder="Describe what you need…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            rows={4}
            maxLength={500}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none resize-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
          />
          <input
            type="text"
            placeholder="Your city (e.g. Pune)"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            required
            maxLength={60}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
          />
          <input
            type="text"
            placeholder="How can people reach you? (optional)"
            value={contactNote}
            onChange={(e) => setContactNote(e.target.value)}
            maxLength={120}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
          />

          {error && <p className="text-xs text-amber-800">{error}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-md shadow-teal-700/25 transition active:scale-[0.98] hover:bg-teal-800 disabled:opacity-60"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Post request
          </button>
        </form>
      </div>
    </div>
  );
}
