import React, { useEffect, useRef, useState } from 'react';
import { X, Store, Camera, Trash2, Upload } from 'lucide-react';
import { BusinessSettings } from '../types/marqei';
import { compressImageFileToBase64, resolveBusinessLogoSrc } from '../utils/marqeiUtils';
import { ErrorPopupToast } from './ErrorPopupToast';

interface EditBusinessModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: BusinessSettings;
  onSave: (updates: Partial<BusinessSettings>) => Promise<void>;
}

export const EditBusinessModal: React.FC<EditBusinessModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSave
}) => {
  const [name, setName] = useState(settings.businessName);
  const [subtitle, setSubtitle] = useState(settings.businessSubtitle);
  const [logoBase64, setLogoBase64] = useState(settings.businessLogoBase64 || '');
  const [isProcessingImg, setIsProcessingImg] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(settings.businessName);
    setSubtitle(settings.businessSubtitle);
    setLogoBase64(settings.businessLogoBase64 || '');
    setErrorMsg('');
  }, [settings, isOpen]);

  if (!isOpen) return null;

  const previewSrc = resolveBusinessLogoSrc(logoBase64);

  const handleSelectImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setIsProcessingImg(true);
    try {
      const optimizedBase64 = await compressImageFileToBase64(file, 320, 0.8);
      setLogoBase64(optimizedBase64);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível carregar a imagem.');
    } finally {
      setIsProcessingImg(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Informe o nome do negócio.');
      return;
    }
    setIsSaving(true);
    try {
      await onSave({
        businessName: name.trim() || 'Meu Negócio',
        businessSubtitle: subtitle.trim() || 'Você está no seu painel de clientes',
        businessLogoBase64: logoBase64
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <ErrorPopupToast message={errorMsg} onClose={() => setErrorMsg('')} />

      <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-[#D6D6DC] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <h3 className="text-base font-bold text-[#0F0F12] flex items-center gap-2">
            <Store className="w-5 h-5 text-[#FF7A1A]" />
            <span>Editar Perfil do Negócio</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Foto / Logo do Negócio */}
          <div className="p-4 rounded-2xl bg-[#F6F6F8] border border-[#D6D6DC]/80 flex items-center gap-4">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessingImg}
              className="w-20 h-20 rounded-full bg-[#FFF0E2] border-2 border-[#FF7A1A]/40 flex items-center justify-center text-[#D95500] shrink-0 overflow-hidden relative group cursor-pointer"
              title="Escolher foto do negócio"
            >
              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt="Logo do negócio"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera className="w-7 h-7" />
              )}
              <span className="absolute inset-0 bg-black/35 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                <Camera className="w-5 h-5" />
              </span>
            </button>

            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <p className="text-xs font-bold text-[#0F0F12]">Foto de perfil do negócio</p>
                <p className="text-[11px] text-[#4A4A56]">
                  Aparece no topo do painel no celular e na web.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isProcessingImg}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#FFF0E2]/60 border border-[#D6D6DC] text-[#0F0F12] text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5 text-[#FF7A1A]" />
                  <span>{isProcessingImg ? 'Carregando...' : previewSrc ? 'Alterar' : 'Escolher'}</span>
                </button>

                {previewSrc && (
                  <button
                    type="button"
                    onClick={() => setLogoBase64('')}
                    className="px-3 py-1.5 rounded-xl bg-[#FDE8E8] hover:bg-red-100 text-[#C62828] text-xs font-bold inline-flex items-center gap-1 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remover</span>
                  </button>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleSelectImage}
                className="sr-only"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1">Nome do Negócio</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1">Subtítulo do Painel</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#4A4A56] hover:bg-gray-100 rounded-xl cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving || isProcessingImg}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#FF7A1A] hover:bg-[#D95500] rounded-xl cursor-pointer disabled:opacity-50"
            >
              {isSaving ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

