import { useState, type FormEvent } from 'react';
import { Flag, Loader2 } from 'lucide-react';
import { reportPost, type ReportReason } from '@/lib/reports';

const REASONS: ReportReason[] = ['Spam', 'Harassment', 'Inappropriate', 'Misleading', 'Other'];

interface ReportModalProps {
  title: string;
  onSubmit: (reason: string, details: string) => Promise<void>;
  onClose: () => void;
  onDone: (msg: string) => void;
}

export default function ReportModal({ title, onSubmit, onClose, onDone }: ReportModalProps) {
  const [reason, setReason] = useState<ReportReason>('Spam');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await onSubmit(reason, details);
      onDone('Report sent — thank you for keeping SnapManch safe');
    } catch (err) {
      onDone(err instanceof Error ? `Could not send report: ${err.message}` : 'Could not send report.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" onClick={onClose}>
      <div
        className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl p-6 pb-8 sm:pb-6 animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
            <Flag className="w-4 h-4 text-amber-700" />
          </div>
          <div>
            <h2 className="text-base font-bold text-teal-900 leading-tight">Report {title}</h2>
            <p className="text-[11px] text-slate-400">Reports are anonymous and reviewed by moderators.</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-2">Why are you reporting this?</p>
            <div className="grid grid-cols-2 gap-2">
              {REASONS.map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setReason(r)}
                  className={`rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    reason === r
                      ? 'bg-teal-50 ring-2 ring-teal-600 text-teal-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Anything else we should know? (optional)"
            rows={3}
            maxLength={300}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none resize-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 focus:bg-white transition"
          />

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white shadow-md shadow-teal-700/25 transition active:scale-[0.98] hover:bg-teal-800 disabled:opacity-60"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Send report
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
