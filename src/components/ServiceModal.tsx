import React, { useEffect, useRef, useState } from 'react';
import { Scissors, X, Camera, Trash2, Upload } from 'lucide-react';
import { ServiceItem } from '../types/marqei';
import {
  compressImageFileToBase64,
  IMAGE_LIMITS,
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
    setErrorMsg('');
    setErrorField(null);
  }, [isOpen, editingService]);

  if (!isOpen) return null;

  const photoPreviewSrc = resolveBusinessLogoSrc(photoBase64);

  const handleSelectPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setIsProcessingPhoto(true);
    try {
      const optimized = await compressImageFileToBase64(
        file,
        IMAGE_LIMITS.THUMBNAIL_MAX_SIZE,
        0.78,
        IMAGE_LIMITS.THUMBNAIL_MAX_BYTES
      );
      setPhotoBase64(optimized);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível carregar a foto do serviço.');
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
          {/* Foto opcional do serviço */}
          <div className="p-3.5 rounded-2xl bg-[#F6F6F8] border border-[#D6D6DC]/80 flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={isProcessingPhoto}
              className="w-16 h-16 rounded-2xl bg-white border border-[#D6D6DC] flex items-center justify-center text-[#D95500] shrink-0 overflow-hidden cursor-pointer"
              title="Foto do serviço (opcional)"
            >
              {photoPreviewSrc ? (
                <img src={photoPreviewSrc} alt="Foto do serviço" className="w-full h-full object-cover" />
              ) : (
                <Camera className="w-6 h-6" />
              )}
            </button>
            <div className="flex-1 min-w-0 space-y-1.5">
              <p className="text-xs font-bold text-[#0F0F12]">Foto do serviço (opcional)</p>
              <p className="text-[11px] text-[#4A4A56]">Aparece na vitrine do link público.</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isProcessingPhoto}
                  onClick={() => photoInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-white border border-[#D6D6DC] text-[11px] font-bold text-[#0F0F12] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3 h-3 text-[#FF7A1A]" />
                  <span>{isProcessingPhoto ? 'Carregando...' : photoPreviewSrc ? 'Alterar' : 'Escolher'}</span>
                </button>
                {photoPreviewSrc && (
                  <button
                    type="button"
                    onClick={() => setPhotoBase64('')}
                    className="px-2.5 py-1 rounded-lg bg-[#FDE8E8] text-[#C62828] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remover</span>
                  </button>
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
    </div>
  );
};
