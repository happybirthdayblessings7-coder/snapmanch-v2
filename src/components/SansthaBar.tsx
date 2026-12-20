import { useState, type FormEvent } from 'react';
import { Plus, Loader2, X, Globe, Lock, Share2, UserPlus } from 'lucide-react';
import Avatar from '@/components/Avatar';
import { createSansthaWithPrivacy, joinSansthaByCode } from '@/lib/groups';
import type { Sanstha } from '@/lib/types';

const EMOJIS = [
  '✨', '📸', '🎨', '🎭', '🏃', '🍜', '🎵', '📚', '🌱', '💻', '🎬', '🧗',
  '🔥', '🌍', '⚽', '🏏', '🧘', '🍛', '☕', '🛕', '🕌', '⛪', '🎉', '🎊',
  '💐', '🌸', '🌻', '🌳', '🏔️', '🏖️', '🚴', '🚗', '✈️', '🛶', '🎣', '🏍️',
  '🏋️', '🤸', '⛹️', '🎾', '🏸', '🏐', '🏈', '🎱', '🏓', '🛹', '⛷️', '🏄',
  '🐘', '🦋', '🐦', '🐬', '🦚', '🐈', '🐕', '🐝', '🦜', '🐢', '🦔', '🐧',
  '🍎', '🥗', '🍲', '🍕', '🍓', '🥭', '🥑', '🍫', '🍩', '🧁', '🍯', '🥘',
  '🎸', '🥁', '🎻', '🎹', '🎤', '🎧', '📻', '🎺', '🪘', '🪕', '🪈', '🖼️',
  '📷', '🎥', '📺', '🎙️', '💡', '🔋', '🛠️', '🪚', '⚙️', '🔬', '🧪', '🔭',
  '✏️', '🖌️', '📝', '📖', '🗓️', '📍', '🗺️', '🧭', '💰', '🛍️', '🎁', '🏅',
  '❤️', '🧡', '💛', '💚', '💙', '💜', '⭐', '🌈', '☀️', '🌙', '⚡', '❄️',
];
const COLORS = [
  'from-teal-600 to-teal-800',
  'from-teal-600 to-emerald-700',
  'from-amber-500 to-orange-600',
  'from-teal-700 to-amber-600',
  'from-emerald-600 to-teal-700',
  'from-rose-500 to-red-700',
  'from-sky-500 to-blue-700',
  'from-violet-500 to-purple-700',
  'from-fuchsia-500 to-pink-700',
  'from-lime-500 to-green-700',
  'from-yellow-400 to-amber-600',
  'from-cyan-500 to-teal-700',
  'from-indigo-500 to-indigo-800',
  'from-orange-500 to-red-600',
  'from-green-500 to-emerald-800',
  'from-pink-500 to-rose-700',
  'from-blue-500 to-cyan-700',
  'from-purple-500 to-fuchsia-800',
  'from-red-500 to-orange-700',
  'from-teal-400 to-cyan-700',
  'from-stone-500 to-stone-800',
  'from-amber-600 to-yellow-700',
  'from-emerald-400 to-teal-600',
  'from-blue-400 to-indigo-700',
];
const CUSTOM_COLOR = 'from-slate-400 to-slate-600';

interface SansthaBarProps {
  sansthas: Sanstha[];
  activeId: string | null;
  onSelect: (id: string | null) => void;
  onCreate: (name: string, emoji: string, color: string, description: string, city: string, isPrivate: boolean) => Promise<boolean>;
  currentUserId: string;
  onToast: (msg: string) => void;
  onSansthaCreated: () => void;
}

export default function SansthaBar({ sansthas, activeId, onSelect, onCreate, currentUserId, onToast, onSansthaCreated }: SansthaBarProps) {
  const [showModal, setShowModal] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [color, setColor] = useState(COLORS[0]);
  const [customColor, setCustomColor] = useState('#0d9488');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const finalColor = color === CUSTOM_COLOR ? customColor : color;
    const ok = await onCreate(name.trim(), emoji, finalColor, description.trim(), city.trim(), isPrivate);
    setBusy(false);
    if (ok) {
      setShowModal(false);
      setName('');
      setDescription('');
      setCity('');
      setIsPrivate(false);
      setEmoji(EMOJIS[0]);
      setColor(COLORS[0]);
      setCustomColor('#0d9488');
    } else {
      setError('Could not create that community — the name may already exist.');
    }
  }

  async function handleJoin(e: FormEvent) {
    e.preventDefault();
    const c = joinCode.trim();
    if (!c || joining) return;
    setJoining(true);
    const res = await joinSansthaByCode(c);
    setJoining(false);
    if (res.ok) {
      setJoinCode('');
      setShowJoin(false);
      onToast('Request sent — waiting for approval');
      onSansthaCreated();
    } else {
      onToast('Could not join — check the code and try again.');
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

          <button
            onClick={() => setShowJoin(true)}
            className="flex flex-col items-center gap-1.5 shrink-0 group"
          >
            <div className="w-16 h-16 rounded-full border-2 border-dashed border-amber-400 group-hover:bg-amber-50 transition flex items-center justify-center">
              <UserPlus className="w-6 h-6 text-amber-600" />
            </div>
            <span className="text-[11px] text-slate-600 max-w-[76px] text-center leading-tight">Join by code</span>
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

      {showJoin && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4" onClick={() => setShowJoin(false)}>
          <div
            className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl p-6 pb-8 sm:pb-6 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-lg font-bold text-teal-900">Join by code</h2>
              <button onClick={() => setShowJoin(false)} className="p-1.5 rounded-full hover:bg-slate-100 transition">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <form onSubmit={handleJoin} className="space-y-4">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                maxLength={6}
                required
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-mono uppercase tracking-widest text-center outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
              />
              <button
                type="submit"
                disabled={joining}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-md shadow-teal-700/25 transition active:scale-[0.98] hover:bg-teal-800 disabled:opacity-60"
              >
                {joining && <Loader2 className="w-4 h-4 animate-spin" />}
                Join
              </button>
            </form>
          </div>
        </div>
      )}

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

              <div className={`flex items-center justify-between rounded-xl border p-3 transition ${isPrivate ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white'}`}>
                <div className="flex items-center gap-2">
                  {isPrivate ? <Lock className="w-4 h-4 text-amber-600" /> : <Globe className="w-4 h-4 text-teal-700" />}
                  <div>
                    <p className="text-xs font-bold text-teal-900">{isPrivate ? 'Private' : 'Public'}</p>
                    <p className="text-[10px] text-slate-500">
                      {isPrivate ? 'Only people with the invite code can join' : 'Anyone can join and see posts'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPrivate((v) => !v)}
                  aria-label="Toggle private community"
                  className={`relative inline-block h-5 w-9 rounded-full transition ${isPrivate ? 'bg-amber-500' : 'bg-slate-300'}`}
                >
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${isPrivate ? 'left-[18px]' : 'left-0.5'}`} />
                </button>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500 mb-2">Pick an icon</p>
                <div className="grid grid-cols-8 gap-1.5 max-h-48 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50 p-2">
                  {EMOJIS.map((e) => (
                    <button
                      type="button"
                      key={e}
                      onClick={() => setEmoji(e)}
                      className={`h-9 w-9 rounded-lg text-lg flex items-center justify-center transition ${
                        emoji === e ? 'bg-teal-100 ring-2 ring-teal-500' : 'bg-white hover:bg-slate-200'
                      }`}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-500 mb-2">Pick a color</p>
                <div className="grid grid-cols-8 gap-2 max-h-48 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50 p-2">
                  {COLORS.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setColor(c)}
                      className={`w-8 h-8 rounded-full bg-gradient-to-tr ${c} transition ${
                        color === c ? 'ring-2 ring-offset-2 ring-teal-900 scale-110' : ''
                      }`}
                    />
                  ))}
                  <label
                    className={`w-8 h-8 rounded-full bg-gradient-to-tr ${CUSTOM_COLOR} flex items-center justify-center cursor-pointer relative transition ${
                      color === CUSTOM_COLOR ? 'ring-2 ring-offset-2 ring-teal-900 scale-110' : ''
                    }`}
                    title="Custom color"
                  >
                    <span className="text-white text-sm leading-none">+</span>
                    <input
                      type="color"
                      value={customColor}
                      onChange={(e) => {
                        setCustomColor(e.target.value);
                        setColor(CUSTOM_COLOR);
                      }}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      aria-label="Pick a custom color"
                    />
                  </label>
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
