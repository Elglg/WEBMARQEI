import React, { useState } from 'react';
import { Scissors, Plus, ArrowLeft, Trash2, Award } from 'lucide-react';
import { ServiceItem } from '../types/marqei';
import { formatMoney, resolveBusinessLogoSrc } from '../utils/marqeiUtils';
import { SaveServicePayload, ServiceModal } from './ServiceModal';

interface ServicesViewProps {
  services: ServiceItem[];
  onSaveService: (service: SaveServicePayload) => Promise<void>;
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

  const openCreate = () => {
    setEditingService(null);
    setIsModalOpen(true);
  };

  const openEdit = (srv: ServiceItem) => {
    setEditingService(srv);
    setIsModalOpen(true);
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
        Toque em qualquer serviço para editar nome, categoria, foto, preço ou duração, ou remova na lixeira.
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
          services.map((srv) => {
            const thumbSrc = resolveBusinessLogoSrc(srv.photoBase64);
            return (
              <div
                key={srv.id}
                onClick={() => openEdit(srv)}
                className="p-4 flex items-center justify-between hover:bg-[#F6F6F8] transition cursor-pointer gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center shrink-0 overflow-hidden">
                    {thumbSrc ? (
                      <img src={thumbSrc} alt={srv.name} className="w-full h-full object-cover" />
                    ) : (
                      <Scissors className="w-5 h-5" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="font-bold text-[#0F0F12] text-xs truncate">{srv.name}</h4>
                      {srv.category && (
                        <span className="px-2 py-0.5 rounded-full bg-[#F6F6F8] border border-[#D6D6DC] text-[10px] font-semibold text-[#4A4A56]">
                          {srv.category}
                        </span>
                      )}
                    </div>
                    {srv.description && (
                      <p className="text-[11px] text-[#4A4A56] mt-0.5 truncate">{srv.description}</p>
                    )}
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
            );
          })
        )}
      </div>

      <ServiceModal
        isOpen={isModalOpen}
        editingService={editingService}
        onClose={() => {
          setIsModalOpen(false);
          setEditingService(null);
        }}
        onSaveService={onSaveService}
      />
    </div>
  );
};
