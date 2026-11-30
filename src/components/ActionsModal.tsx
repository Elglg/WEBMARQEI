import React from 'react';
import {
  X,
  Calendar,
  UserPlus,
  DollarSign,
  Scissors,
  Ban,
  Package,
  Contact,
  Bell,
  Star,
  Shield,
  Link as LinkIcon,
  BellRing,
  Users,
  Lock
} from 'lucide-react';
import { UserRole } from '../types/marqei';

interface ActionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRole: UserRole;
  hasBusinessAccess?: boolean;
  onlineBookingEnabled?: boolean;
  pendingOnlineRequestsCount?: number;
  isAdmin?: boolean;
  onOpenNewAppointment: () => void;
  onOpenNewClient: () => void;
  onOpenNewTransaction: () => void;
  onOpenServices: () => void;
  onOpenBlockTime: () => void;
  onOpenInventory: () => void;
  onOpenClients: () => void;
  onOpenNotifications: () => void;
  onOpenBookingLink?: () => void;
  onOpenOnlineBookingRequests?: () => void;
  onOpenTeam?: () => void;
  onOpenPixSubscription?: () => void;
  onRequireBusinessUpgrade?: (featureName: string) => void;
  onOpenOwnerPanel: () => void;
}

export const ActionsModal: React.FC<ActionsModalProps> = ({
  isOpen,
  onClose,
  currentRole,
  hasBusinessAccess = false,
  onlineBookingEnabled = false,
  pendingOnlineRequestsCount = 0,
  isAdmin = false,
  onOpenNewAppointment,
  onOpenNewClient,
  onOpenNewTransaction,
  onOpenServices,
  onOpenBlockTime,
  onOpenInventory,
  onOpenClients,
  onOpenNotifications,
  onOpenBookingLink,
  onOpenOnlineBookingRequests,
  onOpenTeam,
  onOpenPixSubscription,
  onRequireBusinessUpgrade,
  onOpenOwnerPanel
}) => {
  if (!isOpen) return null;

  const isOwner = currentRole === 'dono';

  const actions = [
    {
      label: 'Novo agendamento',
      icon: Calendar,
      onClick: onOpenNewAppointment
    },
    {
      label: 'Cadastrar cliente',
      icon: UserPlus,
      onClick: onOpenNewClient
    },
    {
      label: 'Lançar entrada/saída',
      icon: DollarSign,
      onClick: onOpenNewTransaction,
      ownerOnly: true
    },
    {
      label: 'Gerenciar serviços',
      icon: Scissors,
      onClick: onOpenServices
    },
    {
      label: 'Bloquear horário',
      icon: Ban,
      onClick: onOpenBlockTime
    },
    {
      label: 'Estoque',
      icon: Package,
      onClick: onOpenInventory
    },
    {
      label: 'Clientes e contatos',
      icon: Contact,
      onClick: onOpenClients
    },
    {
      label: 'Notificações',
      icon: Bell,
      onClick: onOpenNotifications
    }
  ];

  const handleBusinessAction = (featureName: string, action?: () => void) => {
    onClose();
    if (!hasBusinessAccess) {
      onRequireBusinessUpgrade?.(featureName);
      return;
    }
    action?.();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl border border-[#D6D6DC] max-h-[85vh] overflow-y-auto">
        <div className="w-10 h-1.5 bg-gray-300 rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between pb-3">
          <h3 className="text-lg font-bold text-[#0F0F12]">Ações principais</h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mt-2">
          {actions
            .filter((item) => !item.ownerOnly || isOwner)
            .map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    onClose();
                    item.onClick();
                  }}
                  className="p-3.5 rounded-2xl bg-white hover:bg-[#FFF0E2]/30 border-[1.5px] border-[#FFF0E2] hover:border-[#FF7A1A]/50 flex flex-col justify-between min-h-[100px] transition cursor-pointer text-left group"
                >
                  <div className="flex justify-end w-full">
                    <div className="w-8 h-8 rounded-[9px] bg-[#FFF0E2] text-[#D95500] flex items-center justify-center group-hover:scale-105 transition">
                      <Icon className="w-[17px] h-[17px]" />
                    </div>
                  </div>
                  <span className="font-bold text-[#0F0F12] text-[13px] leading-snug">{item.label}</span>
                </button>
              );
            })}

          {isOwner && (
            <>
              {/* Agendamento por Link */}
              <button
                type="button"
                onClick={() => handleBusinessAction('Agendamento por Link', onOpenBookingLink)}
                className={`p-3.5 rounded-2xl bg-white flex flex-col justify-between min-h-[100px] transition cursor-pointer text-left group border-[1.5px] ${
                  !hasBusinessAccess
                    ? 'border-[#BFDBFE] hover:bg-[#EFF6FF]/40'
                    : 'border-[#FFF0E2] hover:border-[#FF7A1A]/50 hover:bg-[#FFF0E2]/30'
                }`}
              >
                <div className="flex items-start justify-between w-full gap-1">
                  {!hasBusinessAccess ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#DBEAFE] text-[9px] font-extrabold text-[#1D4ED8] inline-flex items-center gap-0.5 uppercase">
                      <Lock className="w-2.5 h-2.5" />
                      BUSINESS
                    </span>
                  ) : onlineBookingEnabled ? (
                    <span className="text-[10px] font-bold text-[#0F7838] uppercase">Ativo</span>
                  ) : (
                    <span />
                  )}
                  <div
                    className={`w-8 h-8 rounded-[9px] flex items-center justify-center group-hover:scale-105 transition shrink-0 ${
                      !hasBusinessAccess
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'bg-[#FFF0E2] text-[#D95500]'
                    }`}
                  >
                    <LinkIcon className="w-[17px] h-[17px]" />
                  </div>
                </div>
                <span className="font-bold text-[#0F0F12] text-[13px] leading-snug">
                  Agendamento por Link
                </span>
              </button>

              {/* Solicitações Online */}
              <button
                type="button"
                onClick={() =>
                  handleBusinessAction('Solicitações Online', onOpenOnlineBookingRequests)
                }
                className={`p-3.5 rounded-2xl bg-white flex flex-col justify-between min-h-[100px] transition cursor-pointer text-left group border-[1.5px] ${
                  !hasBusinessAccess
                    ? 'border-[#BFDBFE] hover:bg-[#EFF6FF]/40'
                    : 'border-[#FFF0E2] hover:border-[#FF7A1A]/50 hover:bg-[#FFF0E2]/30'
                }`}
              >
                <div className="flex items-start justify-between w-full gap-1">
                  {!hasBusinessAccess ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#DBEAFE] text-[9px] font-extrabold text-[#1D4ED8] inline-flex items-center gap-0.5 uppercase">
                      <Lock className="w-2.5 h-2.5" />
                      BUSINESS
                    </span>
                  ) : pendingOnlineRequestsCount > 0 ? (
                    <span className="text-[11px] font-extrabold text-[#D95500] tabular-nums">
                      {pendingOnlineRequestsCount} pendente(s)
                    </span>
                  ) : (
                    <span />
                  )}
                  <div
                    className={`w-8 h-8 rounded-[9px] flex items-center justify-center group-hover:scale-105 transition shrink-0 ${
                      !hasBusinessAccess
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'bg-[#FFF0E2] text-[#D95500]'
                    }`}
                  >
                    <BellRing className="w-[17px] h-[17px]" />
                  </div>
                </div>
                <span className="font-bold text-[#0F0F12] text-[13px] leading-snug">
                  Solicitações Online
                </span>
              </button>

              {/* Equipe e Comissões */}
              <button
                type="button"
                onClick={() => handleBusinessAction('Equipe e Comissões', onOpenTeam)}
                className={`p-3.5 rounded-2xl bg-white flex flex-col justify-between min-h-[100px] transition cursor-pointer text-left group border-[1.5px] ${
                  !hasBusinessAccess
                    ? 'border-[#BFDBFE] hover:bg-[#EFF6FF]/40'
                    : 'border-[#FFF0E2] hover:border-[#FF7A1A]/50 hover:bg-[#FFF0E2]/30'
                }`}
              >
                <div className="flex items-start justify-between w-full gap-1">
                  {!hasBusinessAccess ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-[#DBEAFE] text-[9px] font-extrabold text-[#1D4ED8] inline-flex items-center gap-0.5 uppercase">
                      <Lock className="w-2.5 h-2.5" />
                      BUSINESS
                    </span>
                  ) : (
                    <span />
                  )}
                  <div
                    className={`w-8 h-8 rounded-[9px] flex items-center justify-center group-hover:scale-105 transition shrink-0 ${
                      !hasBusinessAccess
                        ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                        : 'bg-[#FFF0E2] text-[#D95500]'
                    }`}
                  >
                    <Users className="w-[17px] h-[17px]" />
                  </div>
                </div>
                <span className="font-bold text-[#0F0F12] text-[13px] leading-snug">
                  Equipe e Comissões
                </span>
              </button>

              {/* Assinatura Pix */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenPixSubscription?.();
                }}
                className="p-3.5 rounded-2xl bg-white hover:bg-[#FFF0E2]/30 border-[1.5px] border-[#FFF0E2] hover:border-[#FF7A1A]/50 flex flex-col justify-between min-h-[100px] transition cursor-pointer text-left group"
              >
                <div className="flex justify-end w-full">
                  <div className="w-8 h-8 rounded-[9px] bg-[#FFF0E2] text-[#FF7A1A] flex items-center justify-center group-hover:scale-105 transition">
                    <Star className="w-[17px] h-[17px]" />
                  </div>
                </div>
                <span className="font-bold text-[#0F0F12] text-[13px] leading-snug">Assinatura Pix</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOwnerPanel();
                  }}
                  className="col-span-2 p-3.5 rounded-2xl bg-white hover:bg-amber-50/40 border-[1.5px] border-amber-200 flex items-center justify-between transition cursor-pointer text-left group"
                >
                  <span className="font-bold text-[#0F0F12] text-[13px]">
                    Painel Dono (Assinantes & Pix)
                  </span>
                  <div className="w-8 h-8 rounded-[9px] bg-amber-100 text-amber-800 flex items-center justify-center group-hover:scale-105 transition">
                    <Shield className="w-[17px] h-[17px]" />
                  </div>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
