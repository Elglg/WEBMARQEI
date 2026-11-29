import React from 'react';
import { X, Briefcase, Check } from 'lucide-react';

interface BusinessUpgradeModalProps {
  isOpen: boolean;
  featureName: string;
  onClose: () => void;
  onOpenBusinessPix: () => void;
}

export const BusinessUpgradeModal: React.FC<BusinessUpgradeModalProps> = ({
  isOpen,
  featureName,
  onClose,
  onOpenBusinessPix
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-[#D6D6DC] space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F0F12]">Recurso do Plano Business</h3>
              <p className="text-xs text-[#4A4A56]">{featureName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[#26262E] leading-relaxed">
          <strong>{featureName}</strong> faz parte do Plano Business. Contas no plano Individual mantêm todas as funções atuais normalmente.
        </p>

        <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-2 text-xs text-blue-950">
          <p className="flex items-center gap-2 font-semibold">
            <Check className="w-4 h-4 text-blue-700 shrink-0" />
            <span>Agendamento por Link público para clientes</span>
          </p>
          <p className="flex items-center gap-2 font-semibold">
            <Check className="w-4 h-4 text-blue-700 shrink-0" />
            <span>Central de Solicitações Online com aprovação em 1 toque</span>
          </p>
          <p className="flex items-center gap-2 font-semibold">
            <Check className="w-4 h-4 text-blue-700 shrink-0" />
            <span>Equipe com múltiplos profissionais e cálculo de comissões</span>
          </p>
        </div>

        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-xl bg-[#F6F6F8] hover:bg-gray-200 text-[#0F0F12] font-bold text-xs cursor-pointer"
          >
            Continuar no Individual
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenBusinessPix();
            }}
            className="flex-1 min-h-[44px] rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs cursor-pointer"
          >
            Conhecer Plano Business
          </button>
        </div>
      </div>
    </div>
  );
};
