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
  onOpenActions,
  currentRole
}) => {
  const isOwner = currentRole === 'dono';

  return (
    <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-gray-200/80 shadow-md">
      <div className="max-w-md mx-auto px-2 flex items-center justify-around h-16 relative">
        {/* 1. Início */}
        <button
          onClick={() => onTabChange('inicio')}
          className={`flex flex-col items-center justify-center flex-1 h-full transition cursor-pointer ${
            activeTab === 'inicio' ? 'text-orange-500 font-semibold' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          <Home className={`w-5 h-5 ${activeTab === 'inicio' ? 'fill-orange-500 text-orange-500' : 'text-gray-600'}`} />
          <span className="text-[11px] mt-1">Início</span>
        </button>

        {/* 2. Agenda */}
        <button
          onClick={() => onTabChange('agenda')}
          className={`flex flex-col items-center justify-center flex-1 h-full transition cursor-pointer ${
            activeTab === 'agenda' ? 'text-orange-500 font-semibold' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          <Calendar className={`w-5 h-5 ${activeTab === 'agenda' ? 'text-orange-500' : 'text-gray-600'}`} />
          <span className="text-[11px] mt-1">Agenda</span>
        </button>

        {/* 3. Ações (Central Orange Action Button) */}
        <div className="flex flex-col items-center justify-center flex-1 h-full">
          <button
            onClick={onOpenActions}
            className="w-12 h-12 -mt-4 rounded-full bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white flex items-center justify-center shadow-md shadow-orange-500/30 transition transform active:scale-95 cursor-pointer"
            title="Ações Rápidas"
          >
            <Plus className="w-6 h-6 stroke-[3]" />
          </button>
          <span className="text-[11px] text-orange-500 font-medium mt-0.5">Ações</span>
        </div>

        {/* 4. Financeiro */}
        <button
          onClick={() => onTabChange('financeiro')}
          className={`flex flex-col items-center justify-center flex-1 h-full transition cursor-pointer ${
            activeTab === 'financeiro' ? 'text-orange-500 font-semibold' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          <DollarSign className={`w-5 h-5 ${activeTab === 'financeiro' ? 'text-orange-500 font-bold' : 'text-gray-600'}`} />
          <span className="text-[11px] mt-1">Financeiro</span>
        </button>

        {/* 5. Clientes */}
        <button
          onClick={() => onTabChange('clientes')}
          className={`flex flex-col items-center justify-center flex-1 h-full transition cursor-pointer ${
            activeTab === 'clientes' ? 'text-orange-500 font-semibold' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          <Users className={`w-5 h-5 ${activeTab === 'clientes' ? 'fill-orange-500 text-orange-500' : 'text-gray-600'}`} />
          <span className="text-[11px] mt-1">Clientes</span>
        </button>
      </div>

      {/* Android Bottom Home Indicator Bar */}
      <div className="pb-1">
        <div className="w-32 h-1 bg-gray-900 rounded-full mx-auto"></div>
      </div>
    </div>
  );
};
