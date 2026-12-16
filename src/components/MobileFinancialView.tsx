import React, { useMemo, useState } from 'react';
import { ArrowUp, ArrowDown, Plus, Lock, Users } from 'lucide-react';
import { Appointment, Client, Professional, Transaction, UserRole } from '../types/marqei';
import { StaffAvatar } from './StaffAvatar';
import {
  formatDateDisplay,
  formatMoney,
  resolveTransactionClientName,
  summarizeByProfessional
} from '../utils/marqeiUtils';

interface MobileFinancialViewProps {
  currentRole: UserRole;
  transactions: Transaction[];
  clients: Client[];
  hasBusinessAccess?: boolean;
  appointments?: Appointment[];
  professionals?: Professional[];
  onOpenNewTransaction: () => void;
  onSelectTransaction: (tx: Transaction) => void;
}

export const MobileFinancialView: React.FC<MobileFinancialViewProps> = ({
  currentRole,
  transactions,
  clients,
  hasBusinessAccess = false,
  appointments = [],
  professionals = [],
  onOpenNewTransaction,
  onSelectTransaction
}) => {
  const isOwner = currentRole === 'dono';
  const [filter, setFilter] = useState<'todos' | 'entradas' | 'saidas'>('todos');
  const [commissionPeriod, setCommissionPeriod] = useState<'month' | 'all'>('month');

  const clientMap = useMemo(() => {
    const map = new Map<string, Client>();
    clients.forEach((c) => map.set(c.id, c));
    return map;
  }, [clients]);

  const profMap = useMemo(() => {
    const map = new Map<string, Professional>();
    professionals.forEach((p) => map.set(p.id, p));
    return map;
  }, [professionals]);

  const totalEntradas = useMemo(
    () => transactions.filter((t) => t.type === 'entrada').reduce((sum, t) => sum + (t.value || 0), 0),
    [transactions]
  );

  const totalSaidas = useMemo(
    () => transactions.filter((t) => t.type === 'saida').reduce((sum, t) => sum + (t.value || 0), 0),
    [transactions]
  );

  const saldoGeral = totalEntradas - totalSaidas;

  const filtered = useMemo(
    () =>
      transactions.filter((t) => {
        if (filter === 'entradas') return t.type === 'entrada';
        if (filter === 'saidas') return t.type === 'saida';
        return true;
      }),
    [transactions, filter]
  );

  const profSummaries = useMemo(
    () =>
      hasBusinessAccess
        ? summarizeByProfessional(appointments, professionals, commissionPeriod)
        : [],
    [hasBusinessAccess, appointments, professionals, commissionPeriod]
  );

  const commissionTotals = useMemo(() => {
    return profSummaries.reduce(
      (acc, item) => ({
        gross: acc.gross + item.grossRevenue,
        commission: acc.commission + item.commissionDue,
        net: acc.net + item.salonNet
      }),
      { gross: 0, commission: 0, net: 0 }
    );
  }, [profSummaries]);

  if (!isOwner) {
    return (
      <div className="bg-white rounded-2xl p-6 border border-[#D6D6DC] text-center space-y-2 mt-4">
        <div className="w-12 h-12 rounded-2xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-[#0F0F12]">Acesso restrito ao Dono</h3>
        <p className="text-xs text-[#4A4A56]">
          Os lançamentos e o saldo geral do negócio são visíveis apenas na conta de Dono.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-24 relative">
      {/* 1. Card Saldo Geral Dinâmico */}
      <div className="bg-white rounded-2xl p-5 border border-[#D6D6DC]">
        <p className="text-xs text-[#4A4A56] font-medium">Saldo Geral</p>
        <p
          className={`text-3xl font-extrabold tracking-tight mt-1 tabular-nums ${
            saldoGeral >= 0 ? 'text-[#0F7838]' : 'text-[#C62828]'
          }`}
        >
          {formatMoney(saldoGeral)}
        </p>

        <div className="grid grid-cols-2 gap-4 mt-4 pt-3 border-t border-gray-100">
          <div>
            <p className="text-xs text-[#4A4A56] font-medium">Entradas</p>
            <p className="text-base font-bold text-[#0F7838] mt-0.5 tabular-nums">
              {formatMoney(totalEntradas)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#4A4A56] font-medium">Saídas</p>
            <p className="text-base font-bold text-[#C62828] mt-0.5 tabular-nums">
              {formatMoney(totalSaidas)}
            </p>
          </div>
        </div>
      </div>

      {/* 1B. Comissões e Equipe (Plano Business) */}
      {hasBusinessAccess && (professionals.length > 0 || profSummaries.length > 0) && (
        <div className="bg-white rounded-2xl p-5 border border-[#D6D6DC] space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#FF7A1A]" />
              <h3 className="text-sm font-bold text-[#0F0F12]">Comissões e Equipe</h3>
            </div>
            <div className="flex gap-1 bg-[#F6F6F8] p-1 rounded-xl border border-[#D6D6DC]">
              <button
                type="button"
                onClick={() => setCommissionPeriod('month')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  commissionPeriod === 'month' ? 'bg-[#FF7A1A] text-white' : 'text-[#4A4A56]'
                }`}
              >
                Mês
              </button>
              <button
                type="button"
                onClick={() => setCommissionPeriod('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  commissionPeriod === 'all' ? 'bg-[#FF7A1A] text-white' : 'text-[#4A4A56]'
                }`}
              >
                Tudo
              </button>
            </div>
          </div>

          {profSummaries.length === 0 ? (
            <p className="text-xs text-[#4A4A56]">
              Nenhum atendimento finalizado com profissional atribuído neste período.
            </p>
          ) : (
            <div className="space-y-2.5">
              {profSummaries.map((item) => {
                const prof = profMap.get(item.professionalId);
                return (
                <div
                  key={item.professionalId}
                  className="p-3 rounded-xl bg-[#F6F6F8] border border-[#D6D6DC]/60 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <StaffAvatar
                        name={item.professionalName}
                        photoBase64={prof?.photoBase64}
                        colorHex={item.colorHex}
                        size="sm"
                      />
                      <span className="text-xs font-bold text-[#0F0F12] truncate">
                        {item.professionalName}
                        {item.isDeletedSnapshot ? ' (histórico)' : ''}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-[#4A4A56] tabular-nums shrink-0">
                      {item.finalizedCount} atend.
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-[#4A4A56] block">Bruto</span>
                      <span className="font-bold text-[#0F0F12] tabular-nums">
                        {formatMoney(item.grossRevenue)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#4A4A56] block">Comissão</span>
                      <span className="font-bold text-[#D95500] tabular-nums">
                        {formatMoney(item.commissionDue)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[#4A4A56] block">Líquido Salão</span>
                      <span className="font-bold text-[#0F7838] tabular-nums">
                        {formatMoney(item.salonNet)}
                      </span>
                    </div>
                  </div>
                </div>
                );
              })}

              <div className="pt-2 border-t border-gray-100 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-[10px] text-[#4A4A56] block">Total Bruto</span>
                  <span className="font-bold text-[#0F0F12] tabular-nums">
                    {formatMoney(commissionTotals.gross)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-[#4A4A56] block">Total Comissões</span>
                  <span className="font-bold text-[#D95500] tabular-nums">
                    {formatMoney(commissionTotals.commission)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-[#4A4A56] block">Líquido Salão</span>
                  <span className="font-bold text-[#0F7838] tabular-nums">
                    {formatMoney(commissionTotals.net)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2. Filter Buttons */}
      <div className="flex items-center gap-2">
        {[
          { id: 'todos', label: 'Todos' },
          { id: 'entradas', label: 'Entradas' },
          { id: 'saidas', label: 'Saídas' }
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id as 'todos' | 'entradas' | 'saidas')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              filter === item.id
                ? 'bg-[#FF7A1A] text-white'
                : 'bg-white text-[#26262E] border border-[#D6D6DC] hover:bg-gray-50'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 3. Transaction List */}
      <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-sm font-semibold text-[#0F0F12]">Nenhum lançamento encontrado</p>
            <p className="text-xs text-[#4A4A56] mt-1">
              Feche contas na agenda ou toque no + para registrar uma entrada ou saída.
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const isIncome = item.type === 'entrada';
            const resolvedClient = item.clientId || item.clientNameSnapshot || item.clientName
              ? resolveTransactionClientName(item, clientMap)
              : '';
            const metaParts = [
              resolvedClient && resolvedClient !== 'Cliente' ? resolvedClient : '',
              formatDateDisplay(item.date) || item.dateStr || '',
              item.paymentMethod || ''
            ].filter(Boolean);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTransaction(item)}
                className="w-full p-4 flex items-center justify-between hover:bg-[#F6F6F8] transition text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isIncome ? 'bg-[#E5F7EC] text-[#0F7838]' : 'bg-[#FDE8E8] text-[#C62828]'
                    }`}
                  >
                    {isIncome ? <ArrowUp className="w-5 h-5" /> : <ArrowDown className="w-5 h-5" />}
                  </div>

                  <div className="min-w-0">
                    <h4 className="font-bold text-[#0F0F12] text-xs truncate">
                      {item.desc || item.title}
                    </h4>
                    <p className="text-[11px] text-[#4A4A56] mt-0.5 truncate">
                      {metaParts.join(' · ')}
                    </p>
                  </div>
                </div>

                <span
                  className={`text-xs font-bold tabular-nums shrink-0 ${
                    isIncome ? 'text-[#0F7838]' : 'text-[#C62828]'
                  }`}
                >
                  {isIncome ? `+ ${formatMoney(item.value)}` : `- ${formatMoney(item.value)}`}
                </span>
              </button>
            );
          })
        )}
      </div>

      {/* FAB Laranja */}
      <button
        type="button"
        onClick={onOpenNewTransaction}
        className="fixed bottom-20 right-6 z-30 w-14 h-14 rounded-full bg-[#FF7A1A] hover:bg-[#D95500] text-white flex items-center justify-center shadow-lg transition transform active:scale-95 cursor-pointer"
        title="Novo Lançamento"
      >
        <Plus className="w-7 h-7 stroke-[2.5]" />
      </button>
    </div>
  );
};
