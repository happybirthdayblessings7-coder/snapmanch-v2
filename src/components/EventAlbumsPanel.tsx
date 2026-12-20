import { useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Loader2, X, Share2, QrCode, CalendarDays, ImagePlus } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/lib/i18n';
import { createEvent, useMyEvents, eventUrl, type EventAlbum } from '@/lib/events';

function downloadQr(code: string, name: string) {
  const svg = document.querySelector(`#qr-${code}`)?.querySelector('svg');
  if (!svg) return;
  const xml = new XMLSerializer().serializeToString(svg);
  const img = new Image();
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  img.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 512);
    ctx.drawImage(img, 32, 32, 448, 448);
    URL.revokeObjectURL(url);
    const a = document.createElement('a');
    a.download = `snapmanch-event-${name.toLowerCase().replace(/\s+/g, '-') || code}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  };
  img.src = url;
}

function QrModal({ event, onClose, onToast }: { event: EventAlbum; onClose: () => void; onToast: (m: string) => void }) {
  const { t } = useI18n();
  const url = eventUrl(event.event_code);

  function share() {
    const message = `📸 ${event.name} — add your photos to our Event Album on SnapManch! ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="bg-white w-full max-w-sm rounded-2xl p-6 animate-fade-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-teal-900 truncate">{event.name}</h3>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-100 transition" aria-label="Close">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>
        <div id={`qr-${event.event_code}`} className="flex justify-center rounded-2xl border border-slate-200 bg-white p-4">
          <QRCodeSVG value={url} size={208} />
        </div>
        <p className="text-[11px] text-slate-400 text-center mt-2 font-mono break-all">{url}</p>
        <p className="text-[11px] text-slate-500 text-center mt-1">
          {t('inviteCode')}: <span className="font-mono font-bold text-teal-800">{event.event_code}</span>
        </p>
        <div className="flex gap-2 mt-4">
          <button
            onClick={share}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
          >
            <Share2 className="w-4 h-4" />
            {t('shareCode')}
          </button>
          <button
            onClick={() => downloadQr(event.event_code, event.name)}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2.5 text-sm font-semibold text-teal-900 transition hover:bg-slate-200"
          >
            <QrCode className="w-4 h-4" />
            QR
          </button>
        </div>
      </div>
    </div>
  );
}

export default function EventAlbumsPanel({ onToast }: { onToast: (m: string) => void }) {
  const { session } = useAuth();
  const { t } = useI18n();
  const { events, reload } = useMyEvents(session?.user.id ?? null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [busy, setBusy] = useState(false);
  const [qrEvent, setQrEvent] = useState<EventAlbum | null>(null);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    const created = await createEvent(name, eventDate || null);
    setBusy(false);
    if (created) {
      setName('');
      setEventDate('');
      setShowForm(false);
      await reload();
      setQrEvent(created);
    } else {
      onToast('Could not create the event album');
    }
  }

  return (
    <div className="px-4 pb-6">
      {!showForm ? (
        <button
          onClick={() => setShowForm(true)}
          className="w-full flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-teal-300 bg-teal-50/60 py-3.5 text-sm font-semibold text-teal-800 hover:bg-teal-50 transition"
        >
          <ImagePlus className="w-4 h-4" />
          Create Event Album
        </button>
      ) : (
        <form onSubmit={handleCreate} className="rounded-2xl border border-teal-200 bg-teal-50/50 p-3.5 space-y-2.5">
          <p className="text-sm font-bold text-teal-900 flex items-center gap-1.5">
            <CalendarDays className="w-4 h-4 text-teal-700" />
            Create Event Album
          </p>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Event name (e.g. Annual Day 2026)"
            required
            maxLength={50}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
          />
          <input
            type="date"
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-teal-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 transition"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={!name.trim() || busy}
              className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-teal-700 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
            >
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              Create & Show QR
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-200 transition"
            >
              {t('cancel')}
            </button>
          </div>
        </form>
      )}

      {events.length > 0 && (
        <ul className="mt-3 space-y-2">
          {events.map((ev) => (
            <li key={ev.id} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-3">
              <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-teal-600 to-teal-800 flex items-center justify-center shrink-0">
                <CalendarDays className="w-4 h-4 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-teal-900 truncate">{ev.name}</p>
                <p className="text-[11px] text-slate-400 font-mono">
                  {ev.event_code}
                  {ev.event_date ? ` · ${new Date(ev.event_date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}` : ''}
                </p>
              </div>
              <button
                onClick={() => setQrEvent(ev)}
                aria-label="Show QR"
                className="p-2 rounded-full text-teal-700 hover:bg-teal-50 transition"
              >
                <QrCode className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {qrEvent && <QrModal event={qrEvent} onClose={() => setQrEvent(null)} onToast={onToast} />}
    </div>
  );
}
