import { useState, type FormEvent } from 'react';
import { Plus, Loader2, X } from 'lucide-react';
import Avatar from '@/components/Avatar';
import type { Sanstha } from '@/lib/types';

const EMOJIS = ['✨', '📸', '🎨', '🎭', '🏃', '🍜', '🎵', '📚', '🌱', '💻', '🎬', '🧗'];
const COLORS = [
  'from-teal-600 to-teal-800',
  'from-teal-600 to-emerald-700',
  'from-amber-500 to-orange-600',
  'from-teal-700 to-amber-600',
  'from-emerald-600 to-teal-700',
];

interface SansthaBarProps {
  sansthas: Sanstha[];
  activeId: string | null;
  onSelect: (id: string | null) => void;
  onCreate: (name: string, emoji: string, color: string, description: string, city: string) => Promise<boolean>;
}

export default function SansthaBar({ sansthas, activeId, onSelect, onCreate }: SansthaBarProps) {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [color, setColor] = useState(COLORS[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const ok = await onCreate(name.trim(), emoji, color, description.trim(), city.trim());
    setBusy(false);
    if (ok) {
      setShowModal(false);
      setName('');
      setDescription('');
      setCity('');
      setEmoji(EMOJIS[0]);
      setColor(COLORS[0]);
    } else {
      setError('Could not create that community — the name may already exist.');
    }
  }

  return (
    <>
      <div className="bg-white border-b border-slate-100">
        <div className="flex gap-4 overflow-x-auto px-4 py-3 scrollbar-hide">
          <button
            onClick={() => setShowModal(true)}
            className="flex flex-col items-center gap-1.5 shrink-0 group"
          >
            <div className="w-16 h-16 rounded-full border-2 border-dashed border-slate-300 group-hover:border-teal-600 group-hover:bg-teal-50 transition flex items-center justify-center">
              <Plus className="w-6 h-6 text-slate-400 group-hover:text-teal-700 transition" />
            </div>
            <span className="text-[11px] text-slate-600 max-w-[76px] text-center leading-tight">New Community</span>
          </button>

          <button onClick={() => onSelect(null)} className="flex flex-col items-center gap-1.5 shrink-0">
            <div className={`rounded-full ${activeId === null ? 'ring-2 ring-amber-500 ring-offset-2' : ''}`}>
              <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-slate-300 to-slate-400 flex items-center justify-center">
                <span className="text-xl">🌍</span>
              </div>
            </div>
            <span className={`text-[11px] max-w-[64px] truncate ${activeId === null ? 'font-semibold text-teal-900' : 'text-slate-600'}`}>
              All
            </span>
          </button>

          {sansthas.map((s) => (
            <button
              key={s.id}
              onClick={() => onSelect(activeId === s.id ? null : s.id)}
              className="flex flex-col items-center gap-1.5 shrink-0"
            >
              <div className={`rounded-full ${activeId === s.id ? 'ring-2 ring-amber-500 ring-offset-2' : ''}`}>
                <Avatar name={s.name} color={s.color} size="lg" />
              </div>
              <span className={`text-[11px] max-w-[64px] truncate ${activeId === s.id ? 'font-semibold text-teal-900' : 'text-slate-600'}`}>
                {s.emoji} {s.name}
              </span>
            </button>
          ))}
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" onClick={() => setShowModal(false)}>
          <div
            className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl p-6 pb-8 sm:pb-6 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-teal-900">New Community</h2>
              <button onClick={() => setShowModal(false)} className="p-1.5 rounded-full hover:bg-slate-100 transition">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar name={name || '?'} color={color} size="lg" />
                <input
                  type="text"
                  placeholder="Community name (e.g. Street Photo Club)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={30}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
                />
              </div>

              <input
                type="text"
                placeholder="What is it about? (optional)"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
              />

              <input
                type="text"
                placeholder="City / location (optional)"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                maxLength={60}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
              />

              <div>
                <p className="text-xs font-medium text-slate-500 mb-2">Pick an icon</p>
                <div className="flex flex-wrap gap-2">
                  {EMOJIS.map((e) => (
                    <button
                      type="button"
                      key={e}
                      onClick={() => setEmoji(e)}
                      className={`w-10 h-10 rounded-xl text-lg flex items-center justify-center transition ${
                        emoji === e ? 'bg-teal-100 ring-2 ring-teal-500' : 'bg-slate-100 hover:bg-slate-200'
                      }`}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500 mb-2">Pick a color</p>
                <div className="flex gap-2.5">
                  {COLORS.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setColor(c)}
                      className={`w-9 h-9 rounded-full bg-gradient-to-tr ${c} transition ${
                        color === c ? 'ring-2 ring-offset-2 ring-teal-900 scale-110' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              {error && <p className="text-xs text-amber-800">{error}</p>}

              <button
                type="submit"
                disabled={busy}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-md shadow-teal-700/25 transition active:scale-[0.98] hover:bg-teal-800 disabled:opacity-60"
              >
                {busy && <Loader2 className="w-4 h-4 animate-spin" />}
                Create Community — free
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
