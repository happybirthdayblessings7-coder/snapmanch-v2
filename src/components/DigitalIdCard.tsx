import { QRCodeSVG } from 'qrcode.react';
import { X, Copy, Download, Share2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import Logo from '@/components/Logo';
import Avatar from '@/components/Avatar';

interface DigitalIdCardProps {
  name: string;
  sub: string;
  uniqueId: string;
  color?: string;
  avatarUrl?: string | null;
  username?: string;
  onClose: () => void;
  onToast: (m: string) => void;
}

export default function DigitalIdCard({ name, sub, uniqueId, color = 'from-teal-600 to-teal-800', avatarUrl, username, onClose, onToast }: DigitalIdCardProps) {
  const { t } = useI18n();
  const url = `${window.location.origin}/?id=${uniqueId}`;

  async function copyId() {
    try {
      await navigator.clipboard.writeText(uniqueId);
      onToast(t('codeCopied'));
    } catch {
      onToast(uniqueId);
    }
  }

  function downloadCard() {
    const svg = document.querySelector('#digital-id-qr svg');
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const objectUrl = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = 400;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const grad = ctx.createLinearGradient(0, 0, 640, 400);
      grad.addColorStop(0, '#0f766e');
      grad.addColorStop(1, '#115e59');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 640, 400);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px Inter, sans-serif';
      ctx.fillText('SnapManch Digital ID', 32, 56);
      ctx.fillStyle = '#fcd34d';
      ctx.font = 'bold 34px Inter, sans-serif';
      ctx.fillText(name.slice(0, 24), 32, 120);
      ctx.fillStyle = '#99f6e4';
      ctx.font = '20px Inter, sans-serif';
      ctx.fillText(sub.slice(0, 36), 32, 152);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px monospace';
      ctx.fillText(uniqueId, 32, 230);
      ctx.drawImage(img, 430, 80, 180, 180);
      URL.revokeObjectURL(objectUrl);
      const a = document.createElement('a');
      a.download = `snapmanch-id-${uniqueId}.png`;
      a.href = canvas.toDataURL('image/png');
      a.click();
    };
    img.src = objectUrl;
  }

  function share() {
    const message = `${name} on SnapManch — Digital ID: ${uniqueId}. Join: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="bg-white w-full max-w-sm rounded-2xl p-5 animate-fade-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <Logo size={22} />
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-slate-100 transition" aria-label="Close">
            <X className="w-5 h-5 text-slate-500" />
          </button>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-teal-700 to-teal-900 p-4 text-white flex items-center gap-3">
          <Avatar name={username ?? name} color={color} size="lg" imgUrl={avatarUrl} />
          <div className="flex-1 min-w-0">
            <p className="font-bold truncate">{name}</p>
            <p className="text-[11px] text-teal-200 truncate">{sub || '\u00A0'}</p>
            <p className="mt-1 font-mono text-sm font-bold text-amber-300 tracking-wider">{uniqueId}</p>
          </div>
        </div>

        <div id="digital-id-qr" className="flex justify-center my-4 rounded-2xl border border-slate-200 bg-white p-3">
          <QRCodeSVG value={url} size={160} />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button onClick={copyId} className="flex flex-col items-center gap-1 rounded-xl bg-slate-100 py-2.5 text-[11px] font-semibold text-teal-900 hover:bg-slate-200 transition">
            <Copy className="w-4 h-4" />
            Copy ID
          </button>
          <button onClick={downloadCard} className="flex flex-col items-center gap-1 rounded-xl bg-slate-100 py-2.5 text-[11px] font-semibold text-teal-900 hover:bg-slate-200 transition">
            <Download className="w-4 h-4" />
            Download
          </button>
          <button onClick={share} className="flex flex-col items-center gap-1 rounded-xl bg-slate-100 py-2.5 text-[11px] font-semibold text-teal-900 hover:bg-slate-200 transition">
            <Share2 className="w-4 h-4" />
            Share
          </button>
        </div>
      </div>
    </div>
  );
}
