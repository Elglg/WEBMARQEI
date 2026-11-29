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
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg p-6 shadow-2xl border border-[#D6D6DC] max-h-[85vh] overflow-y-auto">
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
                  className="p-4 rounded-2xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] flex flex-col justify-between h-[94px] transition cursor-pointer text-left group"
                >
                  <div className="flex justify-end w-full">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center group-hover:scale-105 transition">
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>
                  <span className="font-semibold text-[#0F0F12] text-xs">{item.label}</span>
                </button>
              );
            })}

          {isOwner && (
            <>
              {/* Row 5: Agendamento por Link & Solicitações Online */}
              <button
                type="button"
                onClick={() => handleBusinessAction('Agendamento por Link', onOpenBookingLink)}
                className="p-4 rounded-2xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] flex flex-col justify-between h-[94px] transition cursor-pointer text-left group"
              >
                <div className="flex items-start justify-between w-full gap-1">
                  {!hasBusinessAccess ? (
                    <span className="text-[10px] font-extrabold text-blue-700 inline-flex items-center gap-0.5 uppercase">
                      <Lock className="w-3 h-3" />
                      Business
                    </span>
                  ) : onlineBookingEnabled ? (
                    <span className="text-[10px] font-bold text-[#0F7838] uppercase">Ativo</span>
                  ) : (
                    <span />
                  )}
                  <div className="w-9 h-9 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center group-hover:scale-105 transition shrink-0">
                    <LinkIcon className="w-5 h-5" />
                  </div>
                </div>
                <span className="font-semibold text-[#0F0F12] text-xs">Agendamento por Link</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleBusinessAction('Solicitações Online', onOpenOnlineBookingRequests)
                }
                className="p-4 rounded-2xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] flex flex-col justify-between h-[94px] transition cursor-pointer text-left group"
              >
                <div className="flex items-start justify-between w-full gap-1">
                  {!hasBusinessAccess ? (
                    <span className="text-[10px] font-extrabold text-blue-700 inline-flex items-center gap-0.5 uppercase">
                      <Lock className="w-3 h-3" />
                      Business
                    </span>
                  ) : pendingOnlineRequestsCount > 0 ? (
                    <span className="text-[11px] font-extrabold text-[#D95500] tabular-nums">
                      {pendingOnlineRequestsCount} pendente(s)
                    </span>
                  ) : (
                    <span />
                  )}
                  <div className="w-9 h-9 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center group-hover:scale-105 transition shrink-0">
                    <BellRing className="w-5 h-5" />
                  </div>
                </div>
                <span className="font-semibold text-[#0F0F12] text-xs">Solicitações Online</span>
              </button>

              {/* Row 6: Equipe e Comissões & Assinatura Pix */}
              <button
                type="button"
                onClick={() => handleBusinessAction('Equipe e Comissões', onOpenTeam)}
                className="p-4 rounded-2xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] flex flex-col justify-between h-[94px] transition cursor-pointer text-left group"
              >
                <div className="flex items-start justify-between w-full gap-1">
                  {!hasBusinessAccess ? (
                    <span className="text-[10px] font-extrabold text-blue-700 inline-flex items-center gap-0.5 uppercase">
                      <Lock className="w-3 h-3" />
                      Business
                    </span>
                  ) : (
                    <span />
                  )}
                  <div className="w-9 h-9 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center group-hover:scale-105 transition shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                </div>
                <span className="font-semibold text-[#0F0F12] text-xs">Equipe e Comissões</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenPixSubscription) {
                    onOpenPixSubscription();
                  } else {
                    onOpenOwnerPanel();
                  }
                }}
                className="p-4 rounded-2xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] flex flex-col justify-between h-[94px] transition cursor-pointer text-left group"
              >
                <div className="flex justify-end w-full">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF0E2] text-[#FF7A1A] flex items-center justify-center group-hover:scale-105 transition">
                    <Star className="w-5 h-5" />
                  </div>
                </div>
                <span className="font-semibold text-[#0F0F12] text-xs">Assinatura Pix</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOwnerPanel();
                  }}
                  className="col-span-2 p-4 rounded-2xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] flex items-center justify-between transition cursor-pointer text-left group"
                >
                  <span className="font-semibold text-[#0F0F12] text-xs">
                    Painel Dono (Assinantes & Pix)
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center group-hover:scale-105 transition">
                    <Shield className="w-5 h-5" />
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
