import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Crop, Crosshair, ZoomIn } from 'lucide-react';

export interface CropSourceImage {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
}

interface CircularPhotoCropDialogProps {
  source: CropSourceImage;
  title?: string;
  subtitle?: string;
  subjectLabel?: string;
  onCancel: () => void;
  onConfirmCrop: (zoom: number, panNormX: number, panNormY: number) => void;
}

export const CircularPhotoCropDialog: React.FC<CircularPhotoCropDialogProps> = ({
  source,
  title = 'Ajustar foto de perfil',
  subtitle = 'Arraste ou dê zoom para centralizar o rosto no círculo.',
  subjectLabel,
  onCancel,
  onConfirmCrop
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    baseOffsetX: number;
    baseOffsetY: number;
  } | null>(null);

  const [viewportSize, setViewportSize] = useState<number>(280);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);

  const getMaxOffsets = useCallback(
    (targetZoom: number, vpSize = viewportSize) => {
      if (vpSize <= 0) return { maxDx: 0, maxDy: 0, drawnW: vpSize, drawnH: vpSize };
      const baseScale = Math.max(vpSize / source.naturalWidth, vpSize / source.naturalHeight);
      const drawnW = source.naturalWidth * baseScale * targetZoom;
      const drawnH = source.naturalHeight * baseScale * targetZoom;
      return {
        maxDx: Math.max(0, (drawnW - vpSize) / 2),
        maxDy: Math.max(0, (drawnH - vpSize) / 2),
        drawnW,
        drawnH
      };
    },
    [source.naturalHeight, source.naturalWidth, viewportSize]
  );

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setViewportSize(rect.width);
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const obs = new ResizeObserver(measure);
      obs.observe(el);
      return () => obs.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const { maxDx, maxDy, drawnW, drawnH } = getMaxOffsets(zoom);

  useEffect(() => {
    setOffsetX((prev) => Math.max(-maxDx, Math.min(maxDx, prev)));
    setOffsetY((prev) => Math.max(-maxDy, Math.min(maxDy, prev)));
  }, [maxDx, maxDy]);

  const handleZoomChange = (nextZoomRaw: number) => {
    const nextZoom = Math.min(3.5, Math.max(1, nextZoomRaw));
    const bounds = getMaxOffsets(nextZoom);
    setZoom(nextZoom);
    setOffsetX((prev) => Math.max(-bounds.maxDx, Math.min(bounds.maxDx, prev)));
    setOffsetY((prev) => Math.max(-bounds.maxDy, Math.min(bounds.maxDy, prev)));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      baseOffsetX: offsetX,
      baseOffsetY: offsetY
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setOffsetX(Math.max(-maxDx, Math.min(maxDx, drag.baseOffsetX + dx)));
    setOffsetY(Math.max(-maxDy, Math.min(maxDy, drag.baseOffsetY + dy)));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
    }
  };

  const handleApply = () => {
    const panNormX = maxDx > 0.5 ? Math.max(-1, Math.min(1, offsetX / maxDx)) : 0;
    const panNormY = maxDy > 0.5 ? Math.max(-1, Math.min(1, offsetY / maxDy)) : 0;
    onConfirmCrop(zoom, panNormX, panNormY);
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md p-5 shadow-2xl border border-[#D6D6DC] space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center shrink-0">
            <Crop className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-[#0F0F12]">{title}</h4>
            <p className="text-[11px] text-[#4A4A56]">{subtitle}</p>
          </div>
        </div>

        <div className="flex justify-center">
          <div
            ref={viewportRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative w-64 h-64 sm:w-72 sm:h-72 rounded-2xl overflow-hidden bg-[#14141A] border border-[#D6D6DC] touch-none select-none cursor-grab active:cursor-grabbing flex items-center justify-center"
          >
            <img
              src={source.src}
              alt="Prévia do recorte circular"
              draggable={false}
              style={{
                width: drawnW,
                height: drawnH,
                maxWidth: 'none',
                maxHeight: 'none',
                transform: `translate(${offsetX}px, ${offsetY}px)`
              }}
              className="pointer-events-none select-none shrink-0"
            />

            {/* Máscara circular com escurecimento fora do círculo */}
            <div
              className="absolute inset-0 pointer-events-none rounded-full border-2 border-[#FF7A1A]"
              style={{ boxShadow: '0 0 0 9999px rgba(15, 15, 18, 0.58)' }}
            />

            <span className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-black/65 text-white text-[10px] font-semibold pointer-events-none">
              Avatar circular · 1:1
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <ZoomIn className="w-4 h-4 text-[#D95500] shrink-0" />
          <input
            type="range"
            min={1}
            max={3.5}
            step={0.05}
            value={zoom}
            onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
            aria-label="Zoom do recorte circular"
            className="flex-1 accent-[#FF7A1A] cursor-pointer"
          />
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setOffsetX(0);
              setOffsetY(0);
            }}
            className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#D95500] hover:bg-[#FFF0E2] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Centralizar</span>
          </button>
        </div>

        {subjectLabel && (
          <p className="text-[11px] text-[#4A4A56]">
            Profissional: {subjectLabel} · Salvo em 320×320 otimizado para o painel e link público.
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-[#D6D6DC] bg-white hover:bg-gray-50 text-xs font-bold text-[#0F0F12] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="min-h-[44px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-xs font-bold text-white cursor-pointer"
          >
            Aplicar foto
          </button>
        </div>
      </div>
    </div>
  );
};
