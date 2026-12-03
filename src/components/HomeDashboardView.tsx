import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Calendar,
  Plus,
  MessageCircle,
  Award,
  BellRing
} from 'lucide-react';
import { Appointment, Client, UserRole } from '../types/marqei';
import { Transaction } from '../data/initialData';
import { DashboardChecklistCard } from './DashboardChecklistCard';
import { ChecklistItemId, DashboardChecklistState } from '../utils/onboardingEngine';
import {
  calculateAge,
  calculateClientProfileStats,
  calculateLastVisitDate,
  daysBetweenIso,
  formatDateDisplay,
  formatMoney,
  getTodayIsoDate,
  inPeriod,
  isBirthdayToday,
  isFinalizedAppointment,
  normalizePhoneForWhatsApp,
  resolveAppointmentServices,
  resolveClientClassificationType,
  resolveClientName
} from '../utils/marqeiUtils';

interface HomeDashboardViewProps {
  currentRole: UserRole;
  appointments: Appointment[];
  clients: Client[];
  transactions: Transaction[];
  onNavigateToTab: (tab: string) => void;
  onOpenActions: () => void;
  onOpenNewTransaction: () => void;
  onOpenServiceStats: () => void;
  onSelectAppointment: (app: Appointment) => void;
  onSelectClient: (client: Client) => void;
  pendingOnlineRequestsCount?: number;
  onOpenOnlineBookingRequests?: () => void;
  checklistState?: DashboardChecklistState;
  onChecklistItemClick?: (itemId: ChecklistItemId) => void;
  onResumeOnboardingWizard?: () => void;
  onDismissChecklist?: () => void;
  onOpenBusinessUpgrade?: () => void;
}

export const HomeDashboardView: React.FC<HomeDashboardViewProps> = ({
  currentRole,
  appointments,
  clients,
  transactions,
  onNavigateToTab,
  onOpenActions,
  onOpenNewTransaction,
  onOpenServiceStats,
  onSelectAppointment,
  onSelectClient,
  pendingOnlineRequestsCount = 0,
  onOpenOnlineBookingRequests,
  checklistState,
  onChecklistItemClick,
  onResumeOnboardingWizard,
  onDismissChecklist,
  onOpenBusinessUpgrade
}) => {
  const isOwner = currentRole === 'dono';
  const [selectedPeriod, setSelectedPeriod] = useState<'month' | 'week' | 'all'>('month');
  const [periodMenuOpen, setPeriodMenuOpen] = useState(false);

  const today = useMemo(() => getTodayIsoDate(), []);
  const currentMonthPrefix = today.slice(0, 7);

  const clientMap = useMemo(() => {
    const map = new Map<string, Client>();
    clients.forEach((c) => map.set(c.id, c));
    return map;
  }, [clients]);

  // Transações filtradas pelo período selecionado (Fonte única de verdade: Firestore transactions)
  const filteredTransactions = useMemo(
    () => transactions.filter((t) => inPeriod(t.date, selectedPeriod)),
    [transactions, selectedPeriod]
  );

  const inSum = useMemo(
    () => filteredTransactions.filter((t) => t.type === 'entrada').reduce((s, t) => s + (t.value || 0), 0),
    [filteredTransactions]
  );

  const outSum = useMemo(
    () => filteredTransactions.filter((t) => t.type === 'saida').reduce((s, t) => s + (t.value || 0), 0),
    [filteredTransactions]
  );

  const balance = inSum - outSum;

  // Aniversariantes de hoje (somente ativos)
  const birthdayClientsToday = useMemo(
    () => clients.filter((c) => !c.archived && isBirthdayToday(c.birthday)),
    [clients]
  );

  // Próximos compromissos (agendado >= hoje)
  const upcomingAppointments = useMemo(() => {
    const seen = new Set<string>();
    return appointments
      .filter((a) => {
        if (seen.has(a.id)) return false;
        seen.add(a.id);
        return a.status === 'agendado' && a.date >= today;
      })
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
      .slice(0, 5);
  }, [appointments, today]);

  // Ranking real de clientes por faturamento finalizado (somente ativos)
  const topClients = useMemo(() => {
    const seen = new Set<string>();
    return clients
      .filter((c) => {
        if (c.archived || seen.has(c.id)) return false;
        seen.add(c.id);
        return true;
      })
      .map((client) => {
        const stats = calculateClientProfileStats(client.id, appointments);
        return { client, total: stats.totalSpent, visits: stats.finalizedCount };
      })
      .filter((item) => item.visits > 0 && item.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [clients, appointments]);

  // Agendamentos de clientes novos (baseado estritamente no histórico real)
  const newClientsAppts = useMemo(() => {
    const newIds = new Set(
      clients
        .filter((c) => !c.archived && resolveClientClassificationType(c.id, appointments) === 'novo')
        .map((c) => c.id)
    );
    const seen = new Set<string>();
    return appointments
      .filter((a) => {
        if (seen.has(a.id)) return false;
        seen.add(a.id);
        return newIds.has(a.clientId);
      })
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
      .slice(0, 5);
  }, [clients, appointments]);

  // A receber (Contas em aberto reais)
  const openAccounts = useMemo(() => {
    const seen = new Set<string>();
    return appointments
      .filter((a) => {
        if (seen.has(a.id)) return false;
        seen.add(a.id);
        const due = (a.value || 0) - (a.paidValue || 0);
        return a.value > 0 && due > 0.009 && a.status !== 'cancelado';
      })
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [appointments]);

  const totalDue = useMemo(
    () => openAccounts.reduce((sum, a) => sum + Math.max(0, (a.value || 0) - (a.paidValue || 0)), 0),
    [openAccounts]
  );

  // Resumo de hoje & Mês atual (idêntico ao HomeScreen.kt)
  const todayAppts = useMemo(() => {
    const seen = new Set<string>();
    return appointments.filter((a) => {
      if (seen.has(a.id)) return false;
      seen.add(a.id);
      return a.date === today && a.status !== 'cancelado';
    });
  }, [appointments, today]);

  const todayExpected = useMemo(() => todayAppts.reduce((s, a) => s + (a.value || 0), 0), [todayAppts]);
  const todayReceived = useMemo(() => todayAppts.reduce((s, a) => s + (a.paidValue || 0), 0), [todayAppts]);
  const todayDue = Math.max(0, todayExpected - todayReceived);

  const monthTransactions = useMemo(
    () => transactions.filter((t) => (t.date || '').startsWith(currentMonthPrefix)),
    [transactions, currentMonthPrefix]
  );
  const monthIn = useMemo(
    () => monthTransactions.filter((t) => t.type === 'entrada').reduce((s, t) => s + (t.value || 0), 0),
    [monthTransactions]
  );
  const monthOut = useMemo(
    () => monthTransactions.filter((t) => t.type === 'saida').reduce((s, t) => s + (t.value || 0), 0),
    [monthTransactions]
  );
  const monthConcludedAppts = useMemo(() => {
    const seen = new Set<string>();
    return appointments.filter((a) => {
      if (seen.has(a.id)) return false;
      seen.add(a.id);
      return (a.date || '').startsWith(currentMonthPrefix) && isFinalizedAppointment(a);
    }).length;
  }, [appointments, currentMonthPrefix]);

  // Gráfico Faturamento (Últimos 7 dias a partir das transactions de entrada)
  const last7DaysChart = useMemo(() => {
    const daysPt = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
    const now = new Date();
    const list: { iso: string; label: string; value: number }[] = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const value = transactions
        .filter((t) => t.type === 'entrada' && t.date === iso)
        .reduce((s, t) => s + (t.value || 0), 0);
      list.push({ iso, label: daysPt[d.getDay()] || '', value });
    }
    const maxVal = Math.max(10, ...list.map((i) => i.value));
    return { list, maxVal };
  }, [transactions]);

  // Clientes para chamar (última visita >= 30 dias, ativos)
  const dormantList = useMemo(() => {
    return clients
      .filter((c) => !c.archived)
      .map((c) => {
        const lastDate = calculateLastVisitDate(c.id, appointments, today) || c.customLastVisit;
        if (!lastDate) return null;
        const diff = daysBetweenIso(lastDate, today);
        if (diff === null || diff < 30) return null;
        return { client: c, days: diff, lastDate };
      })
      .filter((item): item is { client: Client; days: number; lastDate: string } => item !== null)
      .sort((a, b) => b.days - a.days)
      .slice(0, 6);
  }, [clients, appointments, today]);

  // Serviços mais realizados (estritamente concluídos)
  const topServices = useMemo(() => {
    const statsMap = new Map<string, { count: number; total: number }>();
    const seen = new Set<string>();
    appointments.forEach((appt) => {
      if (seen.has(appt.id)) return;
      seen.add(appt.id);
      if (!isFinalizedAppointment(appt)) return;

      const entries = resolveAppointmentServices(appt);
      if (entries.length <= 1) {
        const key = (entries[0]?.name || appt.service || 'Serviço').trim();
        const curr = statsMap.get(key) || { count: 0, total: 0 };
        statsMap.set(key, { count: curr.count + 1, total: curr.total + (appt.value || 0) });
      } else {
        entries.forEach((entry) => {
          const key = (entry.name || 'Serviço').trim();
          const curr = statsMap.get(key) || { count: 0, total: 0 };
          statsMap.set(key, { count: curr.count + 1, total: curr.total + (entry.price || 0) });
        });
      }
    });

    return Array.from(statsMap.entries())
      .map(([name, val]) => ({ name, count: val.count, total: val.total }))
      .sort((a, b) => b.count - a.count || b.total - a.total)
      .slice(0, 5);
  }, [appointments]);

  const periodLabel =
    selectedPeriod === 'month' ? 'este mês' : selectedPeriod === 'week' ? 'últimos 7 dias' : 'tudo';

  return (
    <div className="space-y-5 pb-24">
      {/* SOLICITAÇÕES ONLINE PENDENTES (PLANO BUSINESS) */}
      {isOwner && pendingOnlineRequestsCount > 0 && onOpenOnlineBookingRequests && (
        <button
          type="button"
          onClick={onOpenOnlineBookingRequests}
          className="w-full p-4 rounded-2xl bg-[#FFF0E2] border border-[#FF7A1A] flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#ffe4cc] transition"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white text-[#D95500] flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#8A3400] truncate">
                {pendingOnlineRequestsCount} solicitação(ões) de agendamento online
              </p>
              <p className="text-[11px] text-[#4A4A56]">
                Toque para aprovar ou recusar pelo link público
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#D95500] inline-flex items-center gap-0.5 shrink-0">
            <span>Revisar</span>
            <ChevronRight className="w-4 h-4" />
          </span>
        </button>
      )}

      {/* 0. ANIVERSARIANTES DE HOJE */}
      {birthdayClientsToday.length > 0 && (
        <div className="bg-[#FFF0E2] rounded-2xl p-4 border border-[#FF7A1A]/30 space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#D95500]">
              Aniversariantes de Hoje ({birthdayClientsToday.length})
            </h2>
          </div>
          <div className="space-y-2">
            {birthdayClientsToday.map((client) => {
              const age = calculateAge(client.birthday);
              const clean = normalizePhoneForWhatsApp(client.phone);
              const waUrl = clean
                ? `https://wa.me/${clean}?text=${encodeURIComponent(
                    `Olá ${client.name}! Feliz aniversário! Desejamos um dia maravilhoso!`
                  )}`
                : undefined;

              return (
                <div
                  key={client.id}
                  onClick={() => onSelectClient(client)}
                  className="bg-white rounded-xl p-3 flex items-center justify-between gap-2 cursor-pointer hover:bg-gray-50 transition"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F0F12] truncate">{client.name}</p>
                    <p className="text-[11px] text-[#4A4A56]">
                      {age !== null ? `Completando ${age} anos hoje!` : 'Fazendo aniversário hoje!'}
                    </p>
                  </div>
                  {waUrl && (
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="px-3 py-1.5 rounded-lg bg-[#0F7838] hover:bg-[#094820] text-white text-xs font-bold shrink-0"
                    >
                      Parabenizar
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CHECKLIST INTELIGENTE (DINÂMICO PELO BANCO REAL) */}
      {isOwner &&
        checklistState &&
        !checklistState.dismissed &&
        onChecklistItemClick &&
        onResumeOnboardingWizard &&
        onDismissChecklist &&
        onOpenBusinessUpgrade && (
          <DashboardChecklistCard
            state={checklistState}
            onItemClick={onChecklistItemClick}
            onResumeWizard={onResumeOnboardingWizard}
            onDismissChecklist={onDismissChecklist}
            onOpenBusinessUpgrade={onOpenBusinessUpgrade}
          />
        )}

      {/* 1. DADOS DO MEU NEGÓCIO (EXCLUSIVO DONO) */}
      {isOwner ? (
        <div
          data-tour-id="HOME_SUMMARY"
          className="bg-white rounded-2xl p-5 border border-[#D6D6DC]"
        >
          <div className="flex items-center justify-between mb-4 relative">
            <h2 className="font-bold text-[#0F0F12] text-sm">Dados do meu negócio</h2>
            <div className="relative">
              <button
                type="button"
                onClick={() => setPeriodMenuOpen((o) => !o)}
                className="flex items-center gap-1.5 text-xs font-semibold text-[#26262E] bg-[#F6F6F8] hover:bg-gray-200/70 px-3 py-1.5 rounded-lg border border-[#D6D6DC] transition cursor-pointer whitespace-nowrap"
              >
                <span>{periodLabel}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#4A4A56]" />
              </button>

              {periodMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-40 bg-white rounded-xl border border-[#D6D6DC] shadow-lg py-1 z-30">
                  {[
                    { id: 'month', label: 'Este mês' },
                    { id: 'week', label: 'Últimos 7 dias' },
                    { id: 'all', label: 'Todo período' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSelectedPeriod(opt.id as 'month' | 'week' | 'all');
                        setPeriodMenuOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                        selectedPeriod === opt.id
                          ? 'bg-[#FFF0E2] text-[#D95500]'
                          : 'text-[#0F0F12] hover:bg-[#F6F6F8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-left mb-5">
            <div>
              <p className="text-xs text-[#4A4A56] font-medium">Receitas</p>
              <p className="text-base sm:text-lg font-bold text-[#0F7838] mt-0.5 tabular-nums">
                {formatMoney(inSum)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#4A4A56] font-medium">Despesas</p>
              <p className="text-base sm:text-lg font-bold text-[#C62828] mt-0.5 tabular-nums">
                {formatMoney(outSum)}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#4A4A56] font-medium">Saldo</p>
              <p
                className={`text-base sm:text-lg font-bold mt-0.5 tabular-nums ${
                  balance >= 0 ? 'text-[#0F7838]' : 'text-[#C62828]'
                }`}
              >
                {formatMoney(balance)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigateToTab('financeiro')}
              className="w-full min-h-[42px] py-2.5 rounded-xl border border-[#FF7A1A] text-[#D95500] font-bold text-xs text-center hover:bg-[#FFF0E2]/60 transition cursor-pointer"
            >
              Ver financeiro
            </button>
            <button
              type="button"
              onClick={onOpenNewTransaction}
              className="w-full min-h-[42px] py-2.5 rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-xs text-center transition cursor-pointer"
            >
              Lançar agora
            </button>
          </div>
        </div>
      ) : (
        <div
          data-tour-id="HOME_SUMMARY"
          className="bg-white rounded-2xl p-5 border border-[#D6D6DC]"
        >
          <h2 className="font-bold text-[#0F0F12] text-sm mb-1">Meu Painel de Atendimento</h2>
          <p className="text-xs text-[#4A4A56]">
            Horários, clientes e atendimentos do dia sincronizados com o MARQEI.
          </p>
        </div>
      )}

      {/* Grid Principal em 2 colunas no Desktop, 1 coluna no Mobile */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* COLUNA ESQUERDA */}
        <div className="space-y-5">
          {/* 2. MEUS PRÓXIMOS COMPROMISSOS */}
          <div>
            <div className="flex items-center justify-between px-1 mb-2">
              <h3 className="text-xs font-bold text-[#4A4A56]">MEUS PRÓXIMOS COMPROMISSOS</h3>
              <button
                type="button"
                onClick={() => onNavigateToTab('agenda')}
                className="text-xs text-[#D95500] font-semibold hover:underline cursor-pointer"
              >
                ver agenda
              </button>
            </div>

            {upcomingAppointments.length > 0 ? (
              <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
                {upcomingAppointments.map((app) => {
                  const client = clientMap.get(app.clientId);
                  const displayName = resolveClientName(client, app.clientNameSnapshot, app.clientName);
                  return (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => onSelectAppointment(app)}
                      className="w-full p-4 flex items-center justify-between hover:bg-[#FFF0E2]/40 transition text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0 pr-2">
                        <div className="w-11 h-11 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center font-bold text-xs shrink-0 tabular-nums">
                          {app.time}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-bold text-[#0F0F12] text-xs truncate">{displayName}</h4>
                          <p className="text-[11px] text-[#4A4A56] mt-0.5 truncate">
                            {app.service} · {formatDateDisplay(app.date)}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs font-bold text-[#D95500] block tabular-nums">
                          {formatMoney(app.value)}
                        </span>
                        <span className="text-[10px] font-semibold text-[#8A3400] mt-0.5 inline-block capitalize">
                          {app.status || 'agendado'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-2xl p-6 border border-[#D6D6DC] text-center">
                <p className="text-sm font-semibold text-[#0F0F12]">Sem compromissos por aqui</p>
                <p className="text-xs text-[#4A4A56] mt-1">Toque em &quot;Ações&quot; para marcar um novo horário.</p>
                <button
                  type="button"
                  onClick={onOpenActions}
                  className="mt-3 px-4 py-2 rounded-xl bg-[#FFF0E2] text-[#D95500] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Novo horário</span>
                </button>
              </div>
            )}
          </div>

          {/* 3. A RECEBER */}
          <div>
            <div className="flex items-center justify-between px-1 mb-2">
              <h3 className="text-xs font-bold text-[#4A4A56]">A RECEBER</h3>
              <button
                type="button"
                onClick={() => onNavigateToTab('financeiro')}
                className="text-xs text-[#D95500] font-semibold hover:underline cursor-pointer"
              >
                ver todos
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-[#D6D6DC] overflow-hidden">
              <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#26262E]">Contas em aberto</span>
                <span className="text-base font-bold text-[#D95500] tabular-nums">{formatMoney(totalDue)}</span>
              </div>

              {openAccounts.length === 0 ? (
                <div className="p-5 text-center">
                  <p className="text-xs font-semibold text-[#0F0F12]">Nenhuma conta em aberto</p>
                  <p className="text-[11px] text-[#4A4A56] mt-0.5">Todos os atendimentos estão quitados.</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {openAccounts.slice(0, 6).map((appt) => {
                    const client = clientMap.get(appt.clientId);
                    const name = resolveClientName(client, appt.clientNameSnapshot, appt.clientName);
                    const due = Math.max(0, (appt.value || 0) - (appt.paidValue || 0));
                    return (
                      <button
                        key={appt.id}
                        type="button"
                        onClick={() => onSelectAppointment(appt)}
                        className="w-full p-4 flex items-center justify-between hover:bg-[#FFF0E2]/40 transition text-left cursor-pointer"
                      >
                        <div className="min-w-0 pr-2">
                          <h4 className="font-semibold text-[#0F0F12] text-xs truncate">{name}</h4>
                          <p className="text-[11px] text-[#4A4A56] mt-0.5 truncate">
                            {appt.service} · {formatDateDisplay(appt.date)}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-[#D95500] tabular-nums shrink-0">
                          {formatMoney(due)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 4. CLIENTES QUE MAIS RENDERAM */}
          <div>
            <div className="flex items-center justify-between px-1 mb-2">
              <h3 className="text-xs font-bold text-[#4A4A56]">CLIENTES QUE MAIS RENDERAM</h3>
              <button
                type="button"
                onClick={() => onNavigateToTab('clientes')}
                className="text-xs text-[#D95500] font-semibold hover:underline cursor-pointer"
              >
                ver todos
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
              {topClients.length === 0 ? (
                <div className="p-5 text-center">
                  <p className="text-xs font-semibold text-[#0F0F12]">Sem atendimentos concluídos ainda</p>
                  <p className="text-[11px] text-[#4A4A56] mt-0.5">
                    Finalize atendimentos para acompanhar suas melhores clientes.
                  </p>
                </div>
              ) : (
                topClients.map((item, idx) => (
                  <button
                    key={item.client.id}
                    type="button"
                    onClick={() => onSelectClient(item.client)}
                    className="w-full p-4 flex items-center justify-between hover:bg-[#F6F6F8] transition text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-2">
                      <div className="w-8 h-8 rounded-full bg-[#E5F7EC] text-[#0F7838] flex items-center justify-center font-bold text-xs shrink-0 tabular-nums">
                        {idx + 1}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-semibold text-[#0F0F12] text-xs truncate">{item.client.name}</h4>
                        <p className="text-[11px] text-[#4A4A56] mt-0.5 tabular-nums">
                          {item.visits} atendimento(s)
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#0F7838] tabular-nums shrink-0">
                      {formatMoney(item.total)}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* 5. CLIENTES NOVOS */}
          <div>
            <div className="px-1 mb-2">
              <h3 className="text-xs font-bold text-[#4A4A56]">CLIENTES NOVOS</h3>
            </div>

            <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
              {newClientsAppts.length === 0 ? (
                <div className="p-5 text-center">
                  <p className="text-xs font-semibold text-[#0F0F12]">Sem clientes novos ainda</p>
                  <p className="text-[11px] text-[#4A4A56] mt-0.5">
                    Clientes com até 1 atendimento finalizado aparecem aqui.
                  </p>
                </div>
              ) : (
                newClientsAppts.map((appt) => {
                  const client = clientMap.get(appt.clientId);
                  const name = resolveClientName(client, appt.clientNameSnapshot, appt.clientName);
                  return (
                    <button
                      key={appt.id}
                      type="button"
                      onClick={() => onSelectAppointment(appt)}
                      className="w-full p-4 flex items-center justify-between hover:bg-[#F6F6F8] transition text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0 pr-2">
                        <div className="w-9 h-9 rounded-xl bg-[#FFF0E2] flex items-center justify-center text-[#D95500] shrink-0">
                          <Calendar className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-semibold text-[#0F0F12] text-xs truncate">{name}</h4>
                          <p className="text-[11px] text-[#4A4A56] mt-0.5 truncate">
                            {appt.service} · {formatDateDisplay(appt.date)}
                          </p>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold uppercase text-[#D95500] shrink-0">NOVO</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* COLUNA DIREITA */}
        <div className="space-y-5">
          {/* 6. RESUMO DE HOJE (6 Cards) */}
          <div>
            <div className="px-1 mb-2">
              <h3 className="text-xs font-bold text-[#4A4A56]">RESUMO DE HOJE</h3>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white rounded-2xl p-4 border border-[#D6D6DC]">
                <p className="text-xs text-[#4A4A56] font-medium">Atendimentos</p>
                <p className="text-2xl font-bold text-[#0F0F12] mt-1 tabular-nums">{todayAppts.length}</p>
                <p className="text-[11px] text-[#4A4A56] mt-1">marcados hoje</p>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-[#D6D6DC]">
                <p className="text-xs text-[#4A4A56] font-medium">Recebido hoje</p>
                <p className="text-xl sm:text-2xl font-bold text-[#0F7838] mt-1 tabular-nums">
                  {formatMoney(todayReceived)}
                </p>
                <p className="text-[11px] text-[#4A4A56] mt-1">pagamentos de hoje</p>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-[#D6D6DC]">
                <p className="text-xs text-[#4A4A56] font-medium">Previsto hoje</p>
                <p className="text-xl sm:text-2xl font-bold text-[#0F0F12] mt-1 tabular-nums">
                  {formatMoney(todayExpected)}
                </p>
                <p className="text-[11px] text-[#4A4A56] mt-1">valor dos serviços</p>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-[#D6D6DC]">
                <p className="text-xs text-[#4A4A56] font-medium">A receber hoje</p>
                <p className="text-xl sm:text-2xl font-bold text-[#D95500] mt-1 tabular-nums">
                  {formatMoney(todayDue)}
                </p>
                <p className="text-[11px] text-[#4A4A56] mt-1">contas em aberto</p>
              </div>

              {isOwner && (
                <>
                  <div className="bg-white rounded-2xl p-4 border border-[#D6D6DC]">
                    <p className="text-xs text-[#4A4A56] font-medium">Faturamento mês</p>
                    <p className="text-xl sm:text-2xl font-bold text-[#0F7838] mt-1 tabular-nums">
                      {formatMoney(monthIn)}
                    </p>
                    <p className="text-[11px] text-[#4A4A56] mt-1 tabular-nums">
                      {monthConcludedAppts} concluídos
                    </p>
                  </div>

                  <div className="bg-white rounded-2xl p-4 border border-[#D6D6DC]">
                    <p className="text-xs text-[#4A4A56] font-medium">Lucro mês</p>
                    <p
                      className={`text-xl sm:text-2xl font-bold mt-1 tabular-nums ${
                        monthIn >= monthOut ? 'text-[#0F7838]' : 'text-[#C62828]'
                      }`}
                    >
                      {formatMoney(monthIn - monthOut)}
                    </p>
                    <p className="text-[11px] text-[#4A4A56] mt-1">receitas menos despesas</p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* 7. FATURAMENTO (Gráfico últimos 7 dias) */}
          {isOwner && (
            <div>
              <div className="flex items-center justify-between px-1 mb-2">
                <h3 className="text-xs font-bold text-[#4A4A56]">FATURAMENTO</h3>
                <span className="text-xs text-[#4A4A56]">últimos 7 dias</span>
              </div>

              <div className="bg-white rounded-2xl p-4 border border-[#D6D6DC]">
                <div className="h-36 flex items-end justify-between gap-2 px-1 pt-4">
                  {last7DaysChart.list.map((d) => {
                    const heightPct = d.value > 0 ? Math.max(8, Math.round((d.value / last7DaysChart.maxVal) * 100)) : 4;
                    return (
                      <div key={d.iso} className="flex-1 flex flex-col items-center justify-end h-full gap-1.5">
                        {d.value > 0 && (
                          <span className="text-[10px] font-semibold text-[#26262E] tabular-nums">
                            {Math.round(d.value)}
                          </span>
                        )}
                        <div className="w-full max-w-[28px] flex-1 flex items-end">
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full rounded-t-md transition-all ${
                              d.value > 0 ? 'bg-[#FF7A1A]' : 'bg-[#E0E0E6]'
                            }`}
                          />
                        </div>
                        <span className="text-[11px] text-[#4A4A56] font-medium">{d.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 8. CLIENTES PARA CHAMAR */}
          <div>
            <div className="flex items-center justify-between px-1 mb-2">
              <h3 className="text-xs font-bold text-[#4A4A56]">CLIENTES PARA CHAMAR</h3>
              <button
                type="button"
                onClick={() => onNavigateToTab('clientes')}
                className="text-xs text-[#D95500] font-semibold hover:underline cursor-pointer"
              >
                ver clientes
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
              {dormantList.length === 0 ? (
                <div className="p-5 text-center">
                  <p className="text-xs font-semibold text-[#0F0F12]">Nenhuma cliente parada</p>
                  <p className="text-[11px] text-[#4A4A56] mt-0.5">
                    Quando uma cliente ficar 30 dias sem vir, ela aparecerá aqui.
                  </p>
                </div>
              ) : (
                dormantList.map(({ client, days, lastDate }) => {
                  const clean = normalizePhoneForWhatsApp(client.phone);
                  const waUrl = clean
                    ? `https://wa.me/${clean}?text=${encodeURIComponent(
                        `Olá ${client.name}! Tudo bem? Sentimos sua falta! Gostaria de agendar um horário?`
                      )}`
                    : undefined;

                  return (
                    <div
                      key={client.id}
                      onClick={() => onSelectClient(client)}
                      className="p-4 flex items-center justify-between gap-2 hover:bg-[#F6F6F8] transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <h4 className="font-bold text-[#0F0F12] text-xs truncate">{client.name}</h4>
                        <p className="text-[11px] text-[#4A4A56] mt-0.5">
                          Última visita: {formatDateDisplay(lastDate)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-xs font-bold text-[#D95500] tabular-nums">{days} dias</span>
                        {waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="px-3 py-1.5 rounded-xl bg-[#E5F7EC] hover:bg-[#d1f0dd] text-[#094820] text-xs font-bold inline-flex items-center gap-1 transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* 9. SERVIÇOS MAIS REALIZADOS */}
          <div>
            <div className="flex items-center justify-between px-1 mb-2">
              <h3 className="text-xs font-bold text-[#4A4A56]">SERVIÇOS MAIS REALIZADOS</h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onOpenServiceStats}
                  className="text-xs text-[#26262E] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5 text-[#FF7A1A]" />
                  <span>ranking</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateToTab('servicos')}
                  className="text-xs text-[#D95500] font-semibold hover:underline cursor-pointer"
                >
                  gerenciar
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
              {topServices.length === 0 ? (
                <div className="p-5 text-center">
                  <p className="text-xs font-semibold text-[#0F0F12]">Nenhum serviço finalizado</p>
                  <p className="text-[11px] text-[#4A4A56] mt-0.5">
                    Os serviços mais realizados aparecem quando você conclui atendimentos.
                  </p>
                </div>
              ) : (
                topServices.map((s, idx) => (
                  <div key={s.name} className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3 min-w-0 pr-2">
                      <div className="w-8 h-8 rounded-full bg-[#E5F7EC] text-[#0F7838] flex items-center justify-center font-bold text-xs shrink-0 tabular-nums">
                        {idx + 1}
                      </div>
                      <div className="min-w-0">
                        <h4 className="font-semibold text-[#0F0F12] text-xs truncate">{s.name}</h4>
                        <p className="text-[11px] text-[#4A4A56] mt-0.5 tabular-nums">
                          {s.count} atendimento(s)
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#0F7838] tabular-nums shrink-0">
                      {formatMoney(s.total)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
