import React from 'react';
import { Home, Calendar, Plus, DollarSign, Users } from 'lucide-react';
import { UserRole } from '../types/marqei';

interface BottomNavBarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  onOpenActions: () => void;
  currentRole: UserRole;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onTabChange,
  onOpenActions
}) => {
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#D6D6DC]/80 shadow-[0_-2px_10px_rgba(15,15,18,0.04)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="max-w-md mx-auto px-2 flex items-center justify-around h-16 relative">
        {/* 1. Início */}
        <button
          type="button"
          onClick={() => onTabChange('inicio')}
          className={`flex flex-col items-center justify-center flex-1 h-full transition cursor-pointer ${
            activeTab === 'inicio'
              ? 'text-[#FF7A1A] font-bold'
              : 'text-[#4A4A56] hover:text-[#0F0F12] font-medium'
          }`}
        >
          <Home
            className={`w-5 h-5 ${
              activeTab === 'inicio' ? 'fill-[#FF7A1A]/15 text-[#FF7A1A]' : 'text-[#4A4A56]'
            }`}
          />
          <span className="text-[11px] mt-1">Início</span>
        </button>

        {/* 2. Agenda */}
        <button
          type="button"
          data-tour-id="NAV_AGENDA"
          onClick={() => onTabChange('agenda')}
          className={`flex flex-col items-center justify-center flex-1 h-full transition cursor-pointer ${
            activeTab === 'agenda'
              ? 'text-[#FF7A1A] font-bold'
              : 'text-[#4A4A56] hover:text-[#0F0F12] font-medium'
          }`}
        >
          <Calendar className={`w-5 h-5 ${activeTab === 'agenda' ? 'text-[#FF7A1A]' : 'text-[#4A4A56]'}`} />
          <span className="text-[11px] mt-1">Agenda</span>
        </button>

        {/* 3. Ações (Botão Central Laranja) */}
        <div className="flex flex-col items-center justify-center flex-1 h-full">
          <button
            type="button"
            data-tour-id="QUICK_ADD_FAB"
            onClick={onOpenActions}
            className="w-12 h-12 -mt-4 rounded-full bg-[#FF7A1A] hover:bg-[#D95500] active:scale-95 text-white flex items-center justify-center shadow-md shadow-[#FF7A1A]/30 transition cursor-pointer"
            title="Ações Rápidas"
          >
            <Plus className="w-6 h-6 stroke-[2.75]" />
          </button>
          <span className="text-[11px] text-[#FF7A1A] font-semibold mt-0.5">Ações</span>
        </div>

        {/* 4. Financeiro */}
        <button
          type="button"
          data-tour-id="NAV_FINANCEIRO"
          onClick={() => onTabChange('financeiro')}
          className={`flex flex-col items-center justify-center flex-1 h-full transition cursor-pointer ${
            activeTab === 'financeiro'
              ? 'text-[#FF7A1A] font-bold'
              : 'text-[#4A4A56] hover:text-[#0F0F12] font-medium'
          }`}
        >
          <DollarSign
            className={`w-5 h-5 ${activeTab === 'financeiro' ? 'text-[#FF7A1A]' : 'text-[#4A4A56]'}`}
          />
          <span className="text-[11px] mt-1">Financeiro</span>
        </button>

        {/* 5. Clientes */}
        <button
          type="button"
          data-tour-id="NAV_CLIENTES"
          onClick={() => onTabChange('clientes')}
          className={`flex flex-col items-center justify-center flex-1 h-full transition cursor-pointer ${
            activeTab === 'clientes'
              ? 'text-[#FF7A1A] font-bold'
              : 'text-[#4A4A56] hover:text-[#0F0F12] font-medium'
          }`}
        >
          <Users
            className={`w-5 h-5 ${
              activeTab === 'clientes' ? 'fill-[#FF7A1A]/15 text-[#FF7A1A]' : 'text-[#4A4A56]'
            }`}
          />
          <span className="text-[11px] mt-1">Clientes</span>
        </button>
      </div>
    </nav>
  );
};
