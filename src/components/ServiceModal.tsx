import React, { useEffect, useRef, useState } from 'react';
import { Scissors, X } from 'lucide-react';
import { ServiceItem } from '../types/marqei';
import { ErrorPopupToast } from './ErrorPopupToast';

interface ServiceModalProps {
  isOpen: boolean;
  editingService: ServiceItem | null;
  onClose: () => void;
  onSaveService: (service: {
    id?: string;
    name: string;
    price: number;
    durationMinutes: number;
  }) => Promise<void>;
}

export const ServiceModal: React.FC<ServiceModalProps> = ({
  isOpen,
  editingService,
  onClose,
  onSaveService
}) => {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('40');
  const [errorMsg, setErrorMsg] = useState('');
  const [errorField, setErrorField] = useState<'name' | 'price' | 'duration' | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const nameRef = useRef<HTMLInputElement | null>(null);
  const priceRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingService) {
      setName(editingService.name);
      setPrice(String(editingService.price));
      setDuration(String(editingService.durationMinutes || editingService.duration || 30));
    } else {
      setName('');
      setPrice('');
      setDuration('40');
    }
    setErrorMsg('');
    setErrorField(null);
  }, [isOpen, editingService]);

  if (!isOpen) return null;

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

    const parsedDuration = Math.max(5, parseInt(duration, 10) || 30);

    setIsSaving(true);
    setErrorMsg('');
    setErrorField(null);
    try {
      await onSaveService({
        id: editingService?.id,
        name: trimmedName,
        price: Number.isFinite(parsedPrice) ? Math.max(0, parsedPrice) : 0,
        durationMinutes: parsedDuration
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <ErrorPopupToast
        message={errorMsg}
        onClose={() => {
          setErrorMsg('');
          setErrorField(null);
        }}
      />

      <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-[#D6D6DC]">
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
                step="5"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2.5 text-sm tabular-nums focus:outline-none focus:border-[#FF7A1A]"
              />
            </div>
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
              disabled={isSaving}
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
