import React from 'react';
import { Pencil, Bell, BellRing, Cloud, LogOut, Shield, Users, HelpCircle, RefreshCw } from 'lucide-react';
import { UserBusinessProfile, UserRole } from '../types/marqei';
import { resolveBusinessLogoSrc } from '../utils/marqeiUtils';
import { PWAInstallButton } from './PWAInstallButton';

interface MobileHeaderProps {
  profile: UserBusinessProfile;
  subtitle: string;
  businessLogoBase64?: string;
  notificationsEnabled?: boolean;
  currentRole: UserRole;
  canToggleRole: boolean;
  isAdmin?: boolean;
  trialDaysRemaining?: number | null;
  isBusinessTrial?: boolean;
  pendingOnlineRequestsCount?: number;
  staffWorkspaceCount?: number;
  onSwitchToStaffMode?: () => void;
  onEditBusiness: () => void;
  onOpenOwnerPanel: () => void;
  onOpenPix?: () => void;
  onOpenOnlineRequests?: () => void;
  onOpenHelpCenter?: () => void;
  onOpenNotifications: () => void;
  onManualSync?: () => void;
  isManualSyncing?: boolean;
  onOpenSyncModal?: () => void;
  onToggleRole: () => void;
  onLogout: () => void;
}

export const MobileHeader: React.FC<MobileHeaderProps> = ({
  profile,
  subtitle,
  businessLogoBase64,
  notificationsEnabled = true,
  currentRole,
  canToggleRole,
  isAdmin = false,
  trialDaysRemaining = null,
  isBusinessTrial = false,
  pendingOnlineRequestsCount = 0,
  staffWorkspaceCount = 0,
  onSwitchToStaffMode,
  onEditBusiness,
  onOpenOwnerPanel,
  onOpenPix,
  onOpenOnlineRequests,
  onOpenHelpCenter,
  onOpenNotifications,
  onManualSync,
  isManualSyncing = false,
  onOpenSyncModal,
  onToggleRole,
  onLogout
}) => {
  const isOwner = currentRole === 'dono';
  const businessLogoSrc = resolveBusinessLogoSrc(businessLogoBase64);

  return (
    <header className="bg-white border-b border-[#D6D6DC]/80 px-4 py-3 sticky top-0 z-30 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex items-center justify-between gap-2 max-w-4xl mx-auto">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onEditBusiness}
            title="Editar foto e nome do negócio"
            className={`w-11 h-11 shrink-0 overflow-hidden cursor-pointer transition flex items-center justify-center ${
              businessLogoSrc
                ? 'rounded-full bg-[#FFF0E2] border border-[#FF7A1A]/25 hover:ring-2 hover:ring-[#FF7A1A]/35'
                : 'rounded-xl bg-white hover:opacity-85'
            }`}
          >
            {businessLogoSrc ? (
              <img
                src={businessLogoSrc}
                alt={profile.displayName || 'Logo do negócio'}
                className="w-full h-full object-cover"
              />
            ) : (
              <img
                src="/icon-512x512.png"
                alt="MARQEI"
                className="w-10 h-10 object-contain"
              />
            )}
          </button>

          <div className="min-w-0" data-tour-id="TOPBAR_SERVICES_OR_BUSINESS">
            <div className="flex items-center gap-1">
              <h1 className="font-bold text-[#0F0F12] text-base leading-tight truncate">
                {profile.displayName || 'Meu Negócio'}
              </h1>
              <button
                type="button"
                onClick={onEditBusiness}
                className="p-1 text-[#FF7A1A] hover:bg-[#FFF0E2] rounded-lg transition cursor-pointer shrink-0"
                title="Editar foto e nome do negócio"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs text-[#4A4A56] truncate max-w-[165px] sm:max-w-xs mt-0.5">
              {isOwner ? subtitle || 'Você está no seu painel de clientes' : 'Painel de Atendimento'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton />

          {isOwner && trialDaysRemaining !== null && trialDaysRemaining > 0 && onOpenPix && (
            <button
              type="button"
              onClick={onOpenPix}
              className={`px-2.5 h-9 rounded-xl border text-xs font-bold transition cursor-pointer tabular-nums ${
                isBusinessTrial
                  ? 'bg-[#EFF6FF] hover:bg-[#DBEAFE] border-[#93C5FD] text-[#1D4ED8]'
                  : 'bg-[#FFF0E2] hover:bg-[#ffe4cc] border-[#FF7A1A]/40 text-[#D95500]'
              }`}
              title="Assinar MARQEI via Pix"
            >
              {isBusinessTrial ? `Teste Business · ${trialDaysRemaining}d` : `${trialDaysRemaining}d teste`}
            </button>
          )}

          {isOwner && pendingOnlineRequestsCount > 0 && onOpenOnlineRequests && (
            <button
              type="button"
              onClick={onOpenOnlineRequests}
              className="relative w-10 h-10 rounded-xl bg-[#FFF0E2] hover:bg-[#ffe4cc] border border-[#FF7A1A]/50 flex items-center justify-center text-[#D95500] transition cursor-pointer"
              title={`${pendingOnlineRequestsCount} solicitação(ões) de agendamento online`}
            >
              <BellRing className="w-4 h-4" />
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C62828] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {pendingOnlineRequestsCount}
              </span>
            </button>
          )}

          {staffWorkspaceCount > 0 && onSwitchToStaffMode && (
            <button
              type="button"
              onClick={onSwitchToStaffMode}
              className="w-10 h-10 rounded-xl bg-[#DBEAFE] hover:bg-[#bfdbfe] border border-[#93C5FD] flex items-center justify-center text-[#1D4ED8] transition cursor-pointer"
              title="Entrar no Modo Equipe"
            >
              <Users className="w-4 h-4" />
            </button>
          )}

          {isOwner && isAdmin && (
            <button
              type="button"
              onClick={onOpenOwnerPanel}
              className="w-10 h-10 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-200 flex items-center justify-center text-amber-800 transition cursor-pointer"
              title="Painel do Dono (Admin)"
            >
              <Shield className="w-4 h-4" />
            </button>
          )}

          {isOwner && onOpenHelpCenter && (
            <button
              type="button"
              onClick={onOpenHelpCenter}
              data-tour-id="TOPBAR_HELP"
              className="w-10 h-10 rounded-xl bg-[#F6F6F8] hover:bg-[#ECECF1] flex items-center justify-center text-[#D95500] transition cursor-pointer"
              title="Central de Ajuda e Guia"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenNotifications}
            className="relative w-10 h-10 rounded-xl bg-[#FFF0E2]/70 hover:bg-[#FFF0E2] flex items-center justify-center text-[#FF7A1A] transition cursor-pointer"
            title="Configurar notificações"
          >
            <Bell className="w-4 h-4 fill-[#FF7A1A]/20" />
            {notificationsEnabled && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#0F7838] ring-2 ring-white" />
            )}
          </button>

          {isOwner && onManualSync && (
            <button
              type="button"
              onClick={onManualSync}
              disabled={isManualSyncing}
              className="w-10 h-10 rounded-xl bg-[#F6F6F8] hover:bg-[#ECECF1] flex items-center justify-center text-[#4A4A56] hover:text-[#0F0F12] transition cursor-pointer disabled:opacity-60"
              title="Sincronizar dados agora"
              aria-label="Sincronizar"
            >
              <RefreshCw className={`w-4 h-4 ${isManualSyncing ? 'animate-spin text-[#FF7A1A]' : ''}`} />
            </button>
          )}

          {isAdmin && onOpenSyncModal && (
            <button
              type="button"
              onClick={onOpenSyncModal}
              className="relative w-10 h-10 rounded-xl bg-[#F6F6F8] hover:bg-gray-200 flex items-center justify-center text-[#0F0F12] transition cursor-pointer"
              title="Sincronização em Nuvem"
            >
              <Cloud className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#0F7838] ring-2 ring-white" />
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="w-10 h-10 rounded-xl bg-[#F6F6F8] hover:bg-[#FDE8E8] flex items-center justify-center text-[#4A4A56] hover:text-[#C62828] transition cursor-pointer"
            title="Sair da Conta"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {canToggleRole && (
        <div className="max-w-4xl mx-auto mt-2 pt-1.5 border-t border-gray-100 flex items-center justify-between text-[11px] text-[#4A4A56]">
          <span className="font-semibold">
            Perfil: {isOwner ? 'Dono (Painel Completo)' : 'Profissional (Painel do Dono Oculto)'}
          </span>
          <button
            type="button"
            onClick={onToggleRole}
            className="text-[#D95500] font-bold hover:underline cursor-pointer"
          >
            {isOwner ? 'Alternar p/ Profissional' : 'Alternar p/ Dono'}
          </button>
        </div>
      )}
    </header>
  );
};
