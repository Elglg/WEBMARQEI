import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Scissors,
  X,
  Trash2,
  Upload,
  Info,
  Sparkles,
  Crop,
  ZoomIn,
  Crosshair
} from 'lucide-react';
import { ServiceItem } from '../types/marqei';
import {
  cropImageSrcTo4x3Base64,
  formatMoney,
  IMAGE_LIMITS,
  readImageFileAsEditableDataUrl,
  resolveBusinessLogoSrc
} from '../utils/marqeiUtils';
import { ErrorPopupToast } from './ErrorPopupToast';

export interface SaveServicePayload {
  id?: string;
  name: string;
  price: number;
  durationMinutes: number;
  description?: string;
  category?: string;
  photoBase64?: string;
}

interface ServiceModalProps {
  isOpen: boolean;
  editingService: ServiceItem | null;
  onClose: () => void;
  onSaveService: (service: SaveServicePayload) => Promise<void>;
}

const DURATION_PRESETS = [
  { mins: 15, label: '15m' },
  { mins: 30, label: '30m' },
  { mins: 45, label: '45m' },
  { mins: 60, label: '1h' },
  { mins: 90, label: '1h30' },
  { mins: 120, label: '2h' },
  { mins: 180, label: '3h' }
];

interface CropSourceState {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
}

export const ServiceModal: React.FC<ServiceModalProps> = ({
  isOpen,
  editingService,
  onClose,
  onSaveService
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('40');
  const [photoBase64, setPhotoBase64] = useState('');
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [cropSource, setCropSource] = useState<CropSourceState | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [errorField, setErrorField] = useState<'name' | 'price' | 'duration' | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const nameRef = useRef<HTMLInputElement | null>(null);
  const priceRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingService) {
      setName(editingService.name);
      setCategory(editingService.category || '');
      setDescription(editingService.description || '');
      setPrice(String(editingService.price));
      setDuration(String(editingService.durationMinutes || editingService.duration || 30));
      setPhotoBase64(editingService.photoBase64 || '');
    } else {
      setName('');
      setCategory('');
      setDescription('');
      setPrice('');
      setDuration('40');
      setPhotoBase64('');
    }
    setCropSource(null);
    setErrorMsg('');
    setErrorField(null);
  }, [isOpen, editingService]);

  if (!isOpen) return null;

  const photoPreviewSrc = resolveBusinessLogoSrc(photoBase64);
  const previewParsedPrice = parseFloat(price.replace(',', '.'));
  const previewPriceValue = Number.isFinite(previewParsedPrice)
    ? Math.max(0, previewParsedPrice)
    : 0;
  const previewDuration = Math.min(720, Math.max(5, parseInt(duration, 10) || 30));

  const openCropperWithSrc = (src: string) => {
    const img = new Image();
    img.onload = () => {
      setCropSource({
        src,
        naturalWidth: Math.max(1, img.naturalWidth || img.width),
        naturalHeight: Math.max(1, img.naturalHeight || img.height)
      });
    };
    img.onerror = () => {
      setErrorMsg('Não foi possível abrir o ajuste 4:3 para esta imagem.');
    };
    img.src = src;
  };

  const handleSelectPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setIsProcessingPhoto(true);
    try {
      const editableDataUrl = await readImageFileAsEditableDataUrl(file, 1280);
      openCropperWithSrc(editableDataUrl);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível carregar a foto do serviço.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleConfirmCrop = async (zoom: number, panNormX: number, panNormY: number) => {
    if (!cropSource) return;
    const targetSrc = cropSource.src;
    setCropSource(null);
    setIsProcessingPhoto(true);
    setErrorMsg('');
    try {
      const encoded = await cropImageSrcTo4x3Base64(targetSrc, {
        zoom,
        panNormX,
        panNormY,
        targetWidth: IMAGE_LIMITS.SERVICE_PHOTO_MAX_WIDTH,
        targetHeight: IMAGE_LIMITS.SERVICE_PHOTO_MAX_HEIGHT,
        maxEncodedBytes: IMAGE_LIMITS.THUMBNAIL_MAX_BYTES
      });
      setPhotoBase64(encoded);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível otimizar a foto recortada.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorField('name');
      setErrorMsg('Informe o nome do serviço.');
      nameRef.current?.focus();
      return;
    }

    const parsedPrice = parseFloat(price.replace(',', '.'));
    if (price.trim() && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
      setErrorField('price');
      setErrorMsg('Informe um valor válido para o serviço.');
      priceRef.current?.focus();
      return;
    }

    const parsedDuration = Math.min(720, Math.max(5, parseInt(duration, 10) || 30));

    setIsSaving(true);
    setErrorMsg('');
    setErrorField(null);
    try {
      await onSaveService({
        id: editingService?.id,
        name: trimmedName,
        price: Number.isFinite(parsedPrice) ? Math.max(0, parsedPrice) : 0,
        durationMinutes: parsedDuration,
        category: category.trim().slice(0, 40),
        description: description.trim().slice(0, 240),
        photoBase64
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível salvar o serviço. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <ErrorPopupToast
        message={errorMsg}
        onClose={() => {
          setErrorMsg('');
          setErrorField(null);
        }}
      />

      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md max-h-[92vh] overflow-y-auto p-6 shadow-2xl border border-[#D6D6DC]">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center">
              <Scissors className="w-4 h-4" />
            </div>
            <h3 className="text-base font-bold text-[#0F0F12]">
              {editingService ? 'Editar Serviço' : 'Novo Serviço'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] rounded-full text-gray-400 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Foto do serviço com instruções 4:3, prévia real da vitrine e recorte */}
          <div className="p-3.5 rounded-2xl bg-[#FAFAFC] border border-[#D6D6DC] space-y-3">
            <p className="text-xs font-bold text-[#0F0F12]">
              Foto do serviço na vitrine (opcional)
            </p>

            {/* Instruções claras de proporção 4:3 */}
            <div className="p-2.5 rounded-xl bg-[#FFF0E2]/70 border border-[#FF7A1A]/30 flex items-start gap-2">
              <Info className="w-4 h-4 text-[#D95500] shrink-0 mt-0.5" />
              <div className="space-y-0.5 text-[11px] leading-snug text-[#0F0F12]">
                <p className="font-bold text-[#D95500]">
                  Como fica na vitrine pública (proporção 4:3)
                </p>
                <p>• Use foto horizontal no formato 4:3 (ex.: 640×480 ou 800×600).</p>
                <p>• Centralize o foco principal no meio e evite textos perto das bordas.</p>
              </div>
            </div>

            {/* Prévia realista do card na vitrine (4:3) */}
            <div className="rounded-2xl overflow-hidden border border-[#D6D6DC] bg-white">
              <div className="relative w-full aspect-[4/3] bg-[#FFF0E2]/50 flex items-center justify-center overflow-hidden">
                {isProcessingPhoto ? (
                  <div className="w-7 h-7 rounded-full border-2 border-[#FF7A1A] border-t-transparent animate-spin" />
                ) : photoPreviewSrc ? (
                  <>
                    <img
                      src={photoPreviewSrc}
                      alt="Prévia da foto do serviço na vitrine 4:3"
                      className="w-full h-full object-cover object-center block"
                    />
                    <span className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-black/65 text-white text-[10px] font-semibold">
                      Prévia na vitrine · 4:3
                    </span>
                  </>
                ) : (
                  <div className="p-4 text-center space-y-1">
                    <Sparkles className="w-6 h-6 text-[#D95500] mx-auto" />
                    <p className="text-xs font-bold text-[#D95500]">
                      Área da foto na vitrine (4:3 horizontal)
                    </p>
                    <p className="text-[11px] text-[#4A4A56]">
                      Ao escolher uma foto, você ajusta o zoom e o enquadramento 4:3.
                    </p>
                  </div>
                )}
              </div>

              {photoPreviewSrc && (
                <div className="px-3 py-2.5 space-y-1 border-t border-gray-100">
                  <div className="flex items-center justify-between gap-2">
                    {category.trim() ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#FFF0E2] text-[#D95500] text-[10px] font-bold truncate">
                        {category.trim()}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="text-[11px] font-semibold text-[#4A4A56] tabular-nums shrink-0">
                      {previewDuration} min
                    </span>
                  </div>
                  <p className="text-xs font-bold text-[#0F0F12] truncate">
                    {name.trim() || 'Nome do serviço'}
                  </p>
                  {description.trim() && (
                    <p className="text-[11px] text-[#4A4A56] line-clamp-2">
                      {description.trim()}
                    </p>
                  )}
                  <p className="text-xs font-extrabold text-[#D95500] tabular-nums pt-0.5">
                    {formatMoney(previewPriceValue)}
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isProcessingPhoto}
                onClick={() => photoInputRef.current?.click()}
                className="flex-1 min-h-[40px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFF0E2]/40 border border-[#FF7A1A] text-xs font-bold text-[#D95500] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {isProcessingPhoto
                    ? 'Processando...'
                    : photoPreviewSrc
                    ? 'Trocar foto'
                    : 'Escolher foto'}
                </span>
              </button>

              {photoPreviewSrc && (
                <>
                  <button
                    type="button"
                    disabled={isProcessingPhoto}
                    onClick={() => openCropperWithSrc(photoPreviewSrc)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFF0E2]/40 border border-[#FF7A1A]/70 text-xs font-bold text-[#D95500] inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>Ajustar 4:3</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoBase64('')}
                    aria-label="Remover foto"
                    className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FDE8E8] hover:bg-[#fbd5d5] text-[#C62828] text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>

            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handleSelectPhoto}
              className="sr-only"
            />
          </div>

          <div>
            <label
              className={`block text-xs font-semibold mb-1 ${
                errorField === 'name' ? 'text-[#C62828]' : 'text-[#26262E]'
              }`}
            >
              Nome do Serviço *
            </label>
            <input
              ref={nameRef}
              type="text"
              placeholder="Ex: Corte Feminino, Manicure..."
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorField === 'name') {
                  setErrorField(null);
                  setErrorMsg('');
                }
              }}
              className={`w-full bg-[#F6F6F8] text-[#0F0F12] rounded-xl px-3 py-2.5 text-sm focus:outline-none ${
                errorField === 'name'
                  ? 'border-2 border-[#C62828]'
                  : 'border border-[#D6D6DC] focus:border-[#FF7A1A]'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1">
              Categoria (opcional)
            </label>
            <input
              type="text"
              maxLength={40}
              placeholder="Ex: Cabelo, Unhas, Sobrancelhas..."
              value={category}
              onChange={(e) => setCategory(e.target.value.slice(0, 40))}
              className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#FF7A1A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1">
              Descrição curta (opcional)
            </label>
            <textarea
              rows={2}
              maxLength={240}
              placeholder="Explique o que está incluso nesse atendimento..."
              value={description}
              onChange={(e) => setDescription(e.target.value.slice(0, 240))}
              className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#FF7A1A] resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                className={`block text-xs font-semibold mb-1 ${
                  errorField === 'price' ? 'text-[#C62828]' : 'text-[#26262E]'
                }`}
              >
                Valor (R$)
              </label>
              <input
                ref={priceRef}
                type="text"
                inputMode="decimal"
                placeholder="50,00"
                value={price}
                onChange={(e) => {
                  setPrice(e.target.value);
                  if (errorField === 'price') {
                    setErrorField(null);
                    setErrorMsg('');
                  }
                }}
                className={`w-full bg-[#F6F6F8] text-[#0F7838] font-bold rounded-xl px-3 py-2.5 text-sm tabular-nums focus:outline-none ${
                  errorField === 'price'
                    ? 'border-2 border-[#C62828]'
                    : 'border border-[#D6D6DC] focus:border-[#FF7A1A]'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#26262E] mb-1">
                Duração (min)
              </label>
              <input
                type="number"
                min="5"
                max="720"
                step="5"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2.5 text-sm tabular-nums focus:outline-none focus:border-[#FF7A1A]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {DURATION_PRESETS.map((preset) => {
              const selected = Number(duration) === preset.mins;
              return (
                <button
                  key={preset.mins}
                  type="button"
                  onClick={() => setDuration(String(preset.mins))}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    selected
                      ? 'bg-[#FFF0E2] border-[#FF7A1A] text-[#D95500]'
                      : 'bg-[#F6F6F8] border-[#D6D6DC] text-[#4A4A56]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#4A4A56] hover:bg-gray-100 rounded-xl cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || isProcessingPhoto}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#FF7A1A] hover:bg-[#D95500] rounded-xl cursor-pointer disabled:opacity-50"
            >
              {isSaving ? 'Salvando...' : 'Salvar Serviço'}
            </button>
          </div>
        </form>
      </div>

      {cropSource && (
        <ServicePhotoCropDialog
          source={cropSource}
          serviceTitle={name}
          onCancel={() => setCropSource(null)}
          onConfirmCrop={handleConfirmCrop}
        />
      )}
    </div>
  );
};

interface ServicePhotoCropDialogProps {
  source: CropSourceState;
  serviceTitle: string;
  onCancel: () => void;
  onConfirmCrop: (zoom: number, panNormX: number, panNormY: number) => void;
}

const ServicePhotoCropDialog: React.FC<ServicePhotoCropDialogProps> = ({
  source,
  serviceTitle,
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

  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 360,
    height: 270
  });
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);

  const getMaxOffsets = useCallback(
    (targetZoom: number, vpW = viewportSize.width, vpH = viewportSize.height) => {
      if (vpW <= 0 || vpH <= 0) return { maxDx: 0, maxDy: 0, drawnW: vpW, drawnH: vpH };
      const baseScale = Math.max(vpW / source.naturalWidth, vpH / source.naturalHeight);
      const drawnW = source.naturalWidth * baseScale * targetZoom;
      const drawnH = source.naturalHeight * baseScale * targetZoom;
      return {
        maxDx: Math.max(0, (drawnW - vpW) / 2),
        maxDy: Math.max(0, (drawnH - vpH) / 2),
        drawnW,
        drawnH
      };
    },
    [source.naturalHeight, source.naturalWidth, viewportSize.height, viewportSize.width]
  );

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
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
    const nextZoom = Math.min(3, Math.max(1, nextZoomRaw));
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
    <div className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md p-5 shadow-2xl border border-[#D6D6DC] space-y-3.5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center shrink-0">
            <Crop className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-[#0F0F12]">Ajustar foto para a vitrine (4:3)</h4>
            <p className="text-[11px] text-[#4A4A56]">
              Arraste ou dê zoom para centralizar o que aparecerá no card.
            </p>
          </div>
        </div>

        <div
          ref={viewportRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden bg-[#14141A] border-2 border-[#FF7A1A] touch-none select-none cursor-grab active:cursor-grabbing flex items-center justify-center"
        >
          <img
            src={source.src}
            alt="Prévia do recorte 4:3 para vitrine"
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

          {/* Grade de regra dos terços */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
            <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
            <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
          </div>

          <span className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-black/65 text-white text-[10.5px] font-semibold pointer-events-none">
            Enquadramento real da vitrine · 4:3
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <ZoomIn className="w-4 h-4 text-[#D95500] shrink-0" />
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
            aria-label="Zoom do recorte"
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

        <p className="text-[11px] text-[#4A4A56]">
          Serviço: {serviceTitle.trim() || 'Seu serviço'} · Dica: deixe o resultado principal no centro da grade.
        </p>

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
            Aplicar corte 4:3
          </button>
        </div>
      </div>
    </div>
  );
};
