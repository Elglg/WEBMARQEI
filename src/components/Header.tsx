import React from 'react';
import {
  Calendar,
  Users,
  Scissors,
  TrendingUp,
  Settings,
  ShieldCheck,
  Plus,
  ShieldAlert,
  Smartphone,
  ExternalLink
} from 'lucide-react';
import { UserBusinessProfile, SubscriptionData } from '../types/marqei';

interface HeaderProps {
  profile: UserBusinessProfile;
  subscription: SubscriptionData;
  activeTab: string;
  onTabChange: (tab: string) => void;
  onOpenNewAppointment: () => void;
  onOpenNewClient: () => void;
  onOpenSyncModal: () => void;
  isFirebaseLive: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  profile,
  subscription,
  activeTab,
  onTabChange,
  onOpenNewAppointment,
  onOpenNewClient,
  onOpenSyncModal,
  isFirebaseLive
}) => {
  const isSubscriptionActive = subscription.status === 'active';

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white sticky top-0 z-30 shadow-md">
      {/* Top Banner de Preservação e Segurança dos Dados */}
      <div className="bg-indigo-950/80 border-b border-indigo-900/40 px-4 py-1.5 text-xs flex flex-wrap items-center justify-between gap-2 text-indigo-200">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="font-medium text-emerald-300">
            {isFirebaseLive ? 'Firestore Conectado em Tempo Real' : 'Modo Seguro MARQEI (Base Android Preservada)'}
          </span>
          <span className="text-slate-400 hidden sm:inline">|</span>
          <span className="text-slate-300 hidden md:inline">
            Projeto: <code className="text-indigo-300 font-mono">gen-lang-client-0250943385</code>
          </span>
        </div>
        <button
          onClick={onOpenSyncModal}
          className="flex items-center gap-1.5 text-indigo-300 hover:text-white transition-colors cursor-pointer font-medium"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Verificação de Segurança</span>
        </button>
      </div>

      {/* Main Header Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4">
        {/* Brand & Business Info */}
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-violet-500 flex items-center justify-center font-black text-xl shadow-lg shadow-indigo-600/30 text-white tracking-wider">
            M
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-lg text-slate-100 tracking-tight leading-none">
                MARQEI <span className="text-xs font-normal px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">WEB</span>
              </h1>
              {isSubscriptionActive ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {subscription.notes || 'Plano Ativo'}
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Período de Teste
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1 font-medium truncate max-w-[200px] sm:max-w-xs">
              {profile.displayName || 'Esmalteria Karol unhas'}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={onOpenNewClient}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-750 border border-slate-750 rounded-lg transition shadow-sm cursor-pointer"
          >
            <Users className="w-4 h-4 text-slate-400" />
            <span>Novo Cliente</span>
          </button>
          
          <button
            onClick={onOpenNewAppointment}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 rounded-lg shadow-lg shadow-indigo-600/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Agendamento</span>
          </button>

          {/* User Avatar */}
          <div className="relative group ml-1">
            <img
              src={profile.photoUrl || "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=100&q=80"}
              alt={profile.displayName}
              className="w-9 h-9 rounded-full ring-2 ring-indigo-500/40 object-cover"
            />
          </div>
        </div>
      </div>

      {/* Navigation Tabs Bar */}
      <nav className="border-t border-slate-800/80 bg-slate-900/95 overflow-x-auto scrollbar-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1 sm:gap-2">
          {[
            { id: 'agenda', label: 'Agenda & Horários', icon: Calendar },
            { id: 'clients', label: 'Clientes', icon: Users },
            { id: 'services', label: 'Serviços', icon: Scissors },
            { id: 'financial', label: 'Financeiro & Caixa', icon: TrendingUp },
            { id: 'settings', label: 'Configurações', icon: Settings },
            { id: 'sync', label: 'Segurança & Firestore', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => onTabChange(tab.id)}
                className={`flex items-center gap-2 py-3 px-3.5 text-xs font-medium border-b-2 whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-indigo-400' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
};
