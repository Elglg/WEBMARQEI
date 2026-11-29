import React, { useState } from 'react';
import { Scissors, Plus, ArrowLeft, Trash2, Award, X } from 'lucide-react';
import { ServiceItem } from '../types/marqei';
import { formatMoney } from '../utils/marqeiUtils';

interface ServicesViewProps {
  services: ServiceItem[];
  onSaveService: (service: { id?: string; name: string; price: number; durationMinutes: number }) => Promise<void>;
  onDeleteService: (serviceId: string) => Promise<void>;
  onOpenStats: () => void;
  onBack?: () => void;
}

export const ServicesView: React.FC<ServicesViewProps> = ({
  services,
  onSaveService,
  onDeleteService,
  onOpenStats,
  onBack
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('40');
  const [isSaving, setIsSaving] = useState(false);

  const openCreate = () => {
    setEditingService(null);
    setName('');
    setPrice('');
    setDuration('40');
    setIsModalOpen(true);
  };

  const openEdit = (srv: ServiceItem) => {
    setEditingService(srv);
    setName(srv.name);
    setPrice(String(srv.price));
    setDuration(String(srv.durationMinutes || srv.duration || 30));
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      await onSaveService({
        id: editingService?.id,
        name: name.trim(),
        price: Math.max(0, parseFloat(price.replace(',', '.')) || 0),
        durationMinutes: Math.max(5, parseInt(duration, 10) || 30)
      });
      setIsModalOpen(false);
      setEditingService(null);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between px-1 gap-2">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-2 text-[#26262E] hover:bg-white rounded-full transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <h2 className="text-lg font-bold text-[#0F0F12]">Gerenciar Serviços</h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenStats}
            className="px-3 py-2 rounded-xl bg-white border border-[#D6D6DC] text-[#0F0F12] font-semibold text-xs flex items-center gap-1.5 hover:bg-gray-50 transition cursor-pointer"
          >
            <Award className="w-4 h-4 text-[#FF7A1A]" />
            <span>Ranking</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="px-4 py-2 rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-xs flex items-center gap-1 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Serviço</span>
          </button>
        </div>
      </div>

      <p className="text-xs text-[#4A4A56] px-1">
        Toque em qualquer serviço para editar nome, preço ou duração, ou remova na lixeira.
      </p>

      <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
        {services.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-sm font-semibold text-[#0F0F12]">Nenhum serviço cadastrado</p>
            <p className="text-xs text-[#4A4A56] mt-1">
              Cadastre seus procedimentos para selecionar rapidamente nos agendamentos.
            </p>
          </div>
        ) : (
          services.map((srv) => (
            <div
              key={srv.id}
              onClick={() => openEdit(srv)}
              className="p-4 flex items-center justify-between hover:bg-[#F6F6F8] transition cursor-pointer gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center shrink-0">
                  <Scissors className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-[#0F0F12] text-xs truncate">{srv.name}</h4>
                  <p className="text-[11px] text-[#4A4A56] mt-0.5 tabular-nums">
                    {srv.durationMinutes || srv.duration || 30} min
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-bold text-[#0F7838] tabular-nums">
                  {formatMoney(srv.price)}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteService(srv.id);
                  }}
                  className="p-2 rounded-lg text-[#C62828] hover:bg-[#FDE8E8] transition cursor-pointer"
                  title="Remover serviço"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-[#D6D6DC]">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <h3 className="text-base font-bold text-[#0F0F12]">
                {editingService ? 'Editar Serviço' : 'Novo Serviço'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="min-h-[36px] min-w-[36px] rounded-full text-gray-400 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#26262E] mb-1">Nome do Serviço</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Blindagem de Unhas"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#26262E] mb-1">Valor (R$)</label>
                  <input
                    type="text"
                    required
                    placeholder="50,00"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F7838] font-bold rounded-xl px-3 py-2.5 text-sm tabular-nums focus:outline-none focus:border-[#FF7A1A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#26262E] mb-1">Duração (min)</label>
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
                  onClick={() => setIsModalOpen(false)}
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
      )}
    </div>
  );
};
