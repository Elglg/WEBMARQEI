import React, { useState, useEffect } from 'react';
import { X, Store } from 'lucide-react';
import { BusinessSettings } from '../types/marqei';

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
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setName(settings.businessName);
    setSubtitle(settings.businessSubtitle);
  }, [settings, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSave({
        businessName: name.trim() || 'Meu Negócio',
        businessSubtitle: subtitle.trim() || 'Você está no seu painel de clientes'
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-[#D6D6DC]">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <h3 className="text-base font-bold text-[#0F0F12] flex items-center gap-2">
            <Store className="w-5 h-5 text-[#FF7A1A]" />
            <span>Editar Perfil do Negócio</span>
          </h3>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1">Nome do Negócio</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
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
              disabled={isSaving}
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
