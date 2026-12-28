import React, { useEffect, useRef, useState } from 'react';

export type FrameId =
  | 'none'
  | 'classic-white'
  | 'vintage-polaroid'
  | 'royal-gold'
  | 'film-noir'
  | 'festival-crimson'
  | 'soft-vignette';

export interface FrameOption {
  id: FrameId;
  label: string;
}

export const SNAPMANCH_FRAMES: FrameOption[] = [
  { id: 'none', label: 'Original' },
  { id: 'classic-white', label: 'Classic White' },
  { id: 'vintage-polaroid', label: 'Polaroid' },
  { id: 'royal-gold', label: 'Royal Gold' },
  { id: 'film-noir', label: 'Film Noir' },
  { id: 'festival-crimson', label: 'Utsav Border' },
  { id: 'soft-vignette', label: 'Soft Vignette' },
];

interface CanvasPhotoFrameProps {
  imageSrc: string;
  caption?: string;
  initialFrame?: FrameId;
  onExport?: (dataUrl: string, frameId: FrameId) => void;
}

export const CanvasPhotoFrame: React.FC<CanvasPhotoFrameProps> = ({
  imageSrc,
  caption = 'SnapManch',
  initialFrame = 'classic-white',
  onExport,
}) => {
  const [selectedFrame, setSelectedFrame] = useState<FrameId>(initialFrame);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageSrc) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const size = 1080;
      canvas.width = size;
      canvas.height = size;

      ctx.clearRect(0, 0, size, size);

      // Base background
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, size, size);

      let x = 0;
      let y = 0;
      let w = size;
      let h = size;

      if (selectedFrame === 'classic-white') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        x = y = 48;
        w = h = size - 96;
      } else if (selectedFrame === 'vintage-polaroid') {
        ctx.fillStyle = '#f8f5ee';
        ctx.fillRect(0, 0, size, size);
        x = y = 44;
        w = size - 88;
        h = size - 180;
      } else if (selectedFrame === 'royal-gold') {
        ctx.fillStyle = '#1b1612';
        ctx.fillRect(0, 0, size, size);
        x = y = 56;
        w = h = size - 112;
      } else if (selectedFrame === 'film-noir') {
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, size, size);
        x = y = 36;
        w = h = size - 72;
      } else if (selectedFrame === 'festival-crimson') {
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(0, 0, size, size);
        x = y = 54;
        w = h = size - 108;
      } else if (selectedFrame === 'soft-vignette') {
        x = y = 0;
        w = h = size;
      }

      // Cover-crop photo into target box
      const imgRatio = img.width / img.height;
      const boxRatio = w / h;
      let sx = 0;
      let sy = 0;
      let sw = img.width;
      let sh = img.height;

      if (imgRatio > boxRatio) {
        sw = img.height * boxRatio;
        sx = (img.width - sw) / 2;
      } else {
        sh = img.width / boxRatio;
        sy = (img.height - sh) / 2;
      }

      if (selectedFrame === 'film-noir') {
        ctx.filter = 'grayscale(100%) contrast(1.15)';
      } else {
        ctx.filter = 'none';
      }

      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
      ctx.filter = 'none';

      // Frame overlays
      if (selectedFrame === 'royal-gold') {
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 10;
        ctx.strokeRect(36, 36, size - 72, size - 72);
      } else if (selectedFrame === 'festival-crimson') {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 6;
        ctx.strokeRect(34, 34, size - 68, size - 68);
      } else if (selectedFrame === 'vintage-polaroid') {
        ctx.fillStyle = '#3f3f46';
        ctx.font = '600 32px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(caption.slice(0, 36), size / 2, size - 56);
      } else if (selectedFrame === 'soft-vignette') {
        const grad = ctx.createRadialGradient(
          size / 2,
          size / 2,
          size * 0.25,
          size / 2,
          size / 2,
          size * 0.72
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, 'rgba(0,0,0,0.55)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
      }

      if (onExport) {
        onExport(canvas.toDataURL('image/jpeg', 0.92), selectedFrame);
      }
    };
    img.src = imageSrc;
  }, [imageSrc, selectedFrame, caption, onExport]);

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-xl border border-neutral-200 bg-neutral-950">
        <canvas ref={canvasRef} className="h-auto w-full block" />
      </div>

      <div className="flex flex-wrap gap-2">
        {SNAPMANCH_FRAMES.map((frame) => {
          const active = selectedFrame === frame.id;
          return (
            <button
              key={frame.id}
              type="button"
              onClick={() => setSelectedFrame(frame.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'bg-emerald-700 text-white'
                  : 'bg-neutral-100 text-neutral-800 hover:bg-neutral-200'
              }`}
            >
              {frame.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
