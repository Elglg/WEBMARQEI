import React, { useMemo, useState } from 'react';
import {
  Calendar,
  DollarSign,
  UserCircle,
  Users,
  ArrowLeftRight,
  LogOut,
  X,
  Clock,
  Percent,
  Check,
  ShoppingBag
} from 'lucide-react';
import {
  Appointment,
  BlockedTime,
  BusinessSettings,
  Professional,
  StaffWorkspaceLink
} from '../types/marqei';
import {
  calculateCommissionAmount,
  decodeAppointmentProducts,
  effectiveCommissionPercent,
  formatIsoDateShort,
  formatMoney,
  getAppointmentServicesOnlyValue,
  getTodayIsoDate,
  isFinalizedAppointment,
  resolveAppointmentProductsTotal,
  resolveAppointmentServices,
  resolveBusinessLogoSrc
} from '../utils/marqeiUtils';
import { MobileAgendaView } from './MobileAgendaView';
import { PWAInstallButton } from './PWAInstallButton';
import { StaffAvatar } from './StaffAvatar';

export type StaffTab = 'agenda' | 'comissoes';

interface StaffModeViewProps {
  activeWorkspace: StaffWorkspaceLink;
  allWorkspaces: StaffWorkspaceLink[];
  appointments: Appointment[];
  blockedTimes: BlockedTime[];
  settings: Partial<BusinessSettings> | null;
  professional: Professional | null;
  userEmail: string;
  isSyncing: boolean;
  workspaceError: string | null;
  onSelectWorkspace: (link: StaffWorkspaceLink) => void;
  onExitToPersonalAccount: () => void;
  onSignOut: () => void;
}

export const StaffModeView: React.FC<StaffModeViewProps> = ({
  activeWorkspace,
  allWorkspaces,
  appointments,
  blockedTimes,
  settings,
  professional,
  userEmail,
  isSyncing,
  workspaceError,
  onSelectWorkspace,
  onExitToPersonalAccount,
  onSignOut
}) => {
  const [currentTab, setCurrentTab] = useState<StaffTab>('agenda');
  const [agendaDate, setAgendaDate] = useState<string>(getTodayIsoDate());
  const [commissionsPeriod, setCommissionsPeriod] = useState<'month' | 'all'>('month');
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);

  const resolvedBusinessName =
    settings?.businessName?.trim() || activeWorkspace.businessName || 'Salão Parceiro';
  const resolvedProfName =
    professional?.name?.trim() || activeWorkspace.professionalName || 'Profissional';
  const resolvedColorHex =
    professional?.colorHex?.trim() || activeWorkspace.colorHex || '#FF6B00';
  const resolvedDefaultPct =
    professional?.commissionPercent ?? activeWorkspace.commissionPercent ?? 0;

  const effectiveProf: Professional = useMemo(
    () =>
      professional || {
        id: activeWorkspace.professionalId,
        name: resolvedProfName,
        specialty: '',
        phone: '',
        email: activeWorkspace.staffEmail,
        colorHex: resolvedColorHex,
        commissionPercent: resolvedDefaultPct,
        active: true,
        availableOnline: true,
        createdAt: 0,
        updatedAt: 0,
        ownerUid: activeWorkspace.ownerUid
      },
    [professional, activeWorkspace, resolvedProfName, resolvedColorHex, resolvedDefaultPct]
  );

  const businessLogoSrc = resolveBusinessLogoSrc(settings?.businessLogoBase64);

  // Cálculos de comissão (idênticos ao StaffCommissionsContent do Android)
  const currentMonthPrefix = useMemo(() => getTodayIsoDate().slice(0, 7), []);
  const todayIso = useMemo(() => getTodayIsoDate(), []);

  const finalizedInPeriod = useMemo(() => {
    const seen = new Set<string>();
    return appointments
      .filter((appt) => {
        if (seen.has(appt.id)) return false;
        seen.add(appt.id);
        if (!isFinalizedAppointment(appt)) return false;
        if (commissionsPeriod === 'month') {
          return (appt.date || '').startsWith(currentMonthPrefix);
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  }, [appointments, commissionsPeriod, currentMonthPrefix]);

  const totalGross = useMemo(
    () => finalizedInPeriod.reduce((sum, a) => sum + (Number(a.value) || 0), 0),
    [finalizedInPeriod]
  );

  const totalCommission = useMemo(
    () =>
      finalizedInPeriod.reduce(
        (sum, a) => sum + calculateCommissionAmount(a, effectiveProf),
        0
      ),
    [finalizedInPeriod, effectiveProf]
  );

  const upcomingCount = useMemo(
    () =>
      appointments.filter(
        (a) =>
          a.status !== 'cancelado' &&
          !isFinalizedAppointment(a) &&
          (a.date || '') >= todayIso
      ).length,
    [appointments, todayIso]
  );

  const liveSelectedAppt = selectedAppointment
    ? appointments.find((a) => a.id === selectedAppointment.id) || selectedAppointment
    : null;

  return (
    <div className="min-h-screen bg-[#F6F6F8] text-[#0F0F12] flex flex-col selection:bg-[#FF7A1A] selection:text-white">
      {/* StaffTopBar */}
      <header className="bg-white border-b border-[#D6D6DC]/80 px-4 py-3 sticky top-0 z-30 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between gap-2 max-w-4xl mx-auto">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-11 h-11 shrink-0 overflow-hidden flex items-center justify-center ${
                businessLogoSrc
                  ? 'rounded-full bg-[#FFF0E2] border border-[#FF7A1A]/25'
                  : 'rounded-xl bg-white'
              }`}
            >
              {businessLogoSrc ? (
                <img
                  src={businessLogoSrc}
                  alt={resolvedBusinessName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src="/icon-512x512.png"
                  alt="MARQEI"
                  className="w-10 h-10 object-contain"
                />
              )}
            </div>

            <div className="min-w-0">
              <h1 className="font-bold text-[#0F0F12] text-base leading-tight truncate">
                {resolvedBusinessName}
              </h1>
              <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                <StaffAvatar
                  name={resolvedProfName}
                  photoBase64={effectiveProf.photoBase64}
                  colorHex={resolvedColorHex}
                  size="xs"
                />
                <span className="text-xs font-semibold text-[#4A4A56] truncate">
                  {resolvedProfName}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <PWAInstallButton />

            <span className="px-2.5 py-1 rounded-full bg-[#DBEAFE] text-[#1D4ED8] text-[10.5px] font-extrabold tracking-wide whitespace-nowrap">
              {isSyncing ? 'SINCR...' : 'EQUIPE'}
            </span>

            <button
              type="button"
              onClick={() => setIsAccountMenuOpen((o) => !o)}
              className="w-10 h-10 rounded-xl bg-[#F6F6F8] hover:bg-gray-200 flex items-center justify-center text-[#0F0F12] transition cursor-pointer"
              title="Conta e troca de espaço"
            >
              <UserCircle className="w-5 h-5" />
            </button>

            {isAccountMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsAccountMenuOpen(false)}
                />
                <div className="absolute right-0 top-12 w-64 bg-white rounded-2xl border border-[#D6D6DC] shadow-xl py-1.5 z-50 overflow-hidden">
                  {userEmail && (
                    <div className="px-3.5 py-2 border-b border-gray-100">
                      <p className="text-[11px] font-bold text-[#1D4ED8]">Modo Equipe</p>
                      <p className="text-xs text-[#4A4A56] truncate">{userEmail}</p>
                    </div>
                  )}

                  {allWorkspaces.length > 1 && (
                    <div className="py-1 border-b border-gray-100">
                      {allWorkspaces.map((link) => {
                        const isCurrent = link.docId === activeWorkspace.docId;
                        return (
                          <button
                            key={link.docId}
                            type="button"
                            onClick={() => {
                              setIsAccountMenuOpen(false);
                              onSelectWorkspace(link);
                            }}
                            className={`w-full px-3.5 py-2.5 text-left text-xs flex items-center gap-2.5 hover:bg-[#F6F6F8] transition cursor-pointer ${
                              isCurrent ? 'font-bold text-[#1D4ED8]' : 'text-[#0F0F12]'
                            }`}
                          >
                            <Users className="w-4 h-4 shrink-0" />
                            <span className="truncate">
                              {isCurrent ? '✓ ' : ''}
                              {link.businessName} ({link.professionalName})
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      onExitToPersonalAccount();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#0F0F12] hover:bg-[#F6F6F8] flex items-center gap-2.5 transition cursor-pointer"
                  >
                    <ArrowLeftRight className="w-4 h-4 text-[#D95500] shrink-0" />
                    <span>Usar minha conta pessoal</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-semibold text-[#C62828] hover:bg-[#FDE8E8]/60 flex items-center gap-2.5 transition cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Sair da conta</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-4 sm:py-6">
        {workspaceError && (
          <div className="mb-4 p-3.5 rounded-2xl bg-[#FDE8E8] border border-[#C62828]/30 text-xs font-semibold text-[#C62828]">
            {workspaceError}
          </div>
        )}

        {currentTab === 'agenda' ? (
          <MobileAgendaView
            appointments={appointments}
            blockedTimes={blockedTimes}
            clients={[]}
            selectedDate={agendaDate}
            onDateChange={setAgendaDate}
            onOpenNewAppointment={() => {}}
            onOpenBlockModal={() => {}}
            onSelectAppointment={(appt) => setSelectedAppointment(appt)}
            onDeleteBlockedTime={async () => {}}
            isReadOnly={true}
          />
        ) : (
          <div className="space-y-4 pb-24">
            {/* Header + Filtro de Período */}
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 className="text-lg font-bold text-[#0F0F12]">Minhas Comissões</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCommissionsPeriod('month')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    commissionsPeriod === 'month'
                      ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                      : 'bg-white text-[#4A4A56] border-[#D6D6DC]'
                  }`}
                >
                  Este mês
                </button>
                <button
                  type="button"
                  onClick={() => setCommissionsPeriod('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    commissionsPeriod === 'all'
                      ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                      : 'bg-white text-[#4A4A56] border-[#D6D6DC]'
                  }`}
                >
                  Tudo
                </button>
              </div>
            </div>

            {/* Card Resumo */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#D6D6DC] space-y-3.5">
              <div className="flex items-center gap-3">
                <StaffAvatar
                  name={resolvedProfName}
                  photoBase64={effectiveProf.photoBase64}
                  colorHex={resolvedColorHex}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="font-bold text-sm text-[#0F0F12] truncate">{resolvedProfName}</p>
                  <p className="text-xs text-[#4A4A56]">
                    Comissão padrão: {resolvedDefaultPct.toFixed(0)}%
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#FFF0E2] border border-[#FF7A1A]/20">
                <p className="text-xs font-semibold text-[#D95500]">
                  {commissionsPeriod === 'month'
                    ? 'Sua comissão neste mês'
                    : 'Sua comissão acumulada'}
                </p>
                <p className="text-2xl font-extrabold text-[#D95500] mt-0.5 tabular-nums">
                  {formatMoney(totalCommission)}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="p-3 rounded-xl bg-[#F6F6F8] border border-[#D6D6DC]/60">
                  <span className="text-[11px] text-[#4A4A56] block">Concluídos</span>
                  <span className="text-sm font-extrabold text-[#0F0F12] tabular-nums">
                    {finalizedInPeriod.length}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F6F6F8] border border-[#D6D6DC]/60">
                  <span className="text-[11px] text-[#4A4A56] block">Produzido</span>
                  <span className="text-sm font-extrabold text-[#0F0F12] tabular-nums">
                    {formatMoney(totalGross)}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F6F6F8] border border-[#D6D6DC]/60">
                  <span className="text-[11px] text-[#4A4A56] block">Próximos</span>
                  <span className="text-sm font-extrabold text-[#0F0F12] tabular-nums">
                    {upcomingCount}
                  </span>
                </div>
              </div>
            </div>

            {/* Lista de atendimentos */}
            <h3 className="text-sm font-bold text-[#0F0F12] px-1">
              Detalhamento por atendimento
            </h3>

            {finalizedInPeriod.length === 0 ? (
              <div className="bg-white rounded-2xl p-5 border border-[#D6D6DC] text-xs text-[#4A4A56]">
                {commissionsPeriod === 'month'
                  ? 'Nenhum atendimento concluído registrado neste mês ainda.'
                  : 'Nenhum atendimento concluído registrado até o momento.'}
              </div>
            ) : (
              <div className="space-y-2.5">
                {finalizedInPeriod.map((appt) => {
                  const pct = effectiveCommissionPercent(appt, effectiveProf);
                  const earned = calculateCommissionAmount(appt, effectiveProf);
                  const serviceBase = getAppointmentServicesOnlyValue(appt);
                  const clientDisplay = appt.clientNameSnapshot || appt.clientName || 'Cliente';

                  return (
                    <button
                      key={appt.id}
                      type="button"
                      onClick={() => setSelectedAppointment(appt)}
                      className="w-full bg-white rounded-2xl p-4 border border-[#D6D6DC] hover:border-[#FF7A1A]/60 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-sm font-bold text-[#0F0F12] truncate">
                          {clientDisplay}
                        </p>
                        <p className="text-xs text-[#4A4A56] truncate">{appt.service}</p>
                        <p className="text-[11px] text-[#4A4A56] tabular-nums">
                          {formatIsoDateShort(appt.date)} às {appt.time} · Serviço{' '}
                          {formatMoney(serviceBase)}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-sm font-extrabold text-[#0F7838] block tabular-nums">
                          {formatMoney(earned)}
                        </span>
                        <span className="text-[11px] font-semibold text-[#D95500] tabular-nums">
                          {pct.toFixed(0)}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* StaffBottomNavBar (2 Abas) */}
      <nav
        aria-label="Navegação do Modo Equipe"
        className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#D6D6DC]/80 shadow-[0_-2px_10px_rgba(15,15,18,0.04)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="max-w-md mx-auto px-6 flex items-center justify-around h-16">
          <button
            type="button"
            onClick={() => setCurrentTab('agenda')}
            className={`flex flex-col items-center justify-center flex-1 h-full transition cursor-pointer ${
              currentTab === 'agenda'
                ? 'text-[#FF7A1A] font-bold'
                : 'text-[#4A4A56] hover:text-[#0F0F12] font-medium'
            }`}
          >
            <Calendar className="w-5 h-5" />
            <span className="text-[11.5px] mt-1">Minha Agenda</span>
          </button>

          <button
            type="button"
            onClick={() => setCurrentTab('comissoes')}
            className={`flex flex-col items-center justify-center flex-1 h-full transition cursor-pointer ${
              currentTab === 'comissoes'
                ? 'text-[#FF7A1A] font-bold'
                : 'text-[#4A4A56] hover:text-[#0F0F12] font-medium'
            }`}
          >
            <DollarSign className="w-5 h-5" />
            <span className="text-[11.5px] mt-1">Minhas Comissões</span>
          </button>
        </div>
      </nav>

      {/* Read-only Appointment Detail Modal */}
      {liveSelectedAppt && (
        <StaffAppointmentDetailModal
          appointment={liveSelectedAppt}
          professional={effectiveProf}
          onClose={() => setSelectedAppointment(null)}
        />
      )}
    </div>
  );
};

interface StaffAppointmentDetailModalProps {
  appointment: Appointment;
  professional: Professional;
  onClose: () => void;
}

const StaffAppointmentDetailModal: React.FC<StaffAppointmentDetailModalProps> = ({
  appointment,
  professional,
  onClose
}) => {
  const isDone = isFinalizedAppointment(appointment);
  const clientDisplay =
    appointment.clientNameSnapshot || appointment.clientName || 'Cliente';
  const parsedServices = resolveAppointmentServices(appointment);
  const attachedProducts = decodeAppointmentProducts(appointment.productsJson);
  const productsTotal = resolveAppointmentProductsTotal(appointment);
  const servicesOnlyValue = getAppointmentServicesOnlyValue(appointment);
  const pct = effectiveCommissionPercent(appointment, professional);
  const commissionAmount = calculateCommissionAmount(appointment, professional);

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl border border-[#D6D6DC] p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4">
        <div className="w-10 h-1.5 bg-gray-300 rounded-full mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                isDone
                  ? 'bg-[#E5F7EC] text-[#0F7838]'
                  : 'bg-[#FFF0E2] text-[#D95500]'
              }`}
            >
              {isDone && <Check className="w-3 h-3" />}
              {isDone ? 'Concluído' : 'Agendado'}
            </span>
            <h3 className="text-lg font-bold text-[#0F0F12] mt-1.5 truncate">
              {clientDisplay}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-[#D6D6DC] space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F0F12] tabular-nums">
            <Clock className="w-4 h-4 text-[#FF7A1A] shrink-0" />
            <span>
              {formatIsoDateShort(appointment.date)} às {appointment.time} (
              {appointment.duration} min)
            </span>
          </div>

          <div className="border-t border-[#D6D6DC]/70 pt-2.5 space-y-1.5">
            {parsedServices.length > 0 ? (
              parsedServices.map((srv, idx) => (
                <div
                  key={`${srv.serviceId || srv.name}-${idx}`}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="font-medium text-[#0F0F12] truncate">{srv.name}</span>
                  <span className="font-bold text-[#0F0F12] tabular-nums shrink-0">
                    {formatMoney(srv.price)}
                  </span>
                </div>
              ))
            ) : (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#0F0F12] truncate">
                  {appointment.service}
                </span>
                <span className="font-bold text-[#0F0F12] tabular-nums shrink-0">
                  {formatMoney(servicesOnlyValue)}
                </span>
              </div>
            )}
          </div>

          {attachedProducts.length > 0 && (
            <div className="border-t border-[#D6D6DC]/70 pt-2.5 space-y-1">
              <p className="text-[11px] font-bold text-[#0F7838] inline-flex items-center gap-1">
                <ShoppingBag className="w-3 h-3" />
                <span>Produtos vinculados ({formatMoney(productsTotal)})</span>
              </p>
              {attachedProducts.map((item, idx) => (
                <div
                  key={`${item.productId || item.name}-${idx}`}
                  className="flex items-center justify-between gap-2 text-[11px] text-[#4A4A56]"
                >
                  <span className="truncate">
                    {item.qty}× {item.name}
                  </span>
                  <span className="font-semibold tabular-nums shrink-0">
                    {formatMoney((item.unitPrice || 0) * Math.max(1, item.qty || 1))}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-3.5 rounded-2xl bg-[#FFF0E2] border border-[#FF7A1A]/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Percent className="w-4 h-4 text-[#D95500] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#D95500]">Sua comissão</p>
              <p className="text-[11px] text-[#0F0F12] tabular-nums truncate">
                {pct.toFixed(0)}% sobre {formatMoney(servicesOnlyValue)}
              </p>
            </div>
          </div>
          <span className="text-base font-extrabold text-[#D95500] tabular-nums shrink-0">
            {formatMoney(commissionAmount)}
          </span>
        </div>

        {appointment.notes?.trim() && (
          <div className="p-3.5 rounded-2xl bg-white border border-[#D6D6DC] space-y-1">
            <p className="text-xs font-bold text-[#4A4A56]">Observações</p>
            <p className="text-xs text-[#0F0F12] leading-relaxed">{appointment.notes}</p>
          </div>
        )}

        <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#D6D6DC] text-[11px] text-[#4A4A56] leading-relaxed">
          Visualização exclusiva do Modo Equipe. Alterações e lançamentos financeiros são realizados pelo salão.
        </div>
      </div>
    </div>
  );
};
