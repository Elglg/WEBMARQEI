import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  DollarSign,
  ArrowUpRight,
  Clock,
  Calendar,
  CheckCircle,
  AlertCircle,
  Scissors,
  Receipt
} from 'lucide-react';
import { Appointment, Client } from '../types/marqei';

interface FinancialViewProps {
  appointments: Appointment[];
  clients: Client[];
}

export const FinancialView: React.FC<FinancialViewProps> = ({
  appointments,
  clients
}) => {
  const [period, setPeriod] = useState<'mes' | 'semana' | 'todos'>('mes');

  const clientMap = useMemo(() => {
    const map = new Map<string, Client>();
    clients.forEach((c) => map.set(c.id, c));
    return map;
  }, [clients]);

  // Cálculos financeiros
  const metrics = useMemo(() => {
    const validAppointments = appointments.filter((a) => a.status !== 'cancelado');
    
    // Total Faturado Realizado (Pago)
    const totalPago = validAppointments
      .filter((a) => a.paymentStatus === 'pago')
      .reduce((acc, curr) => acc + (curr.paidValue || curr.value || 0), 0);

    // Total Pendente
    const totalPendente = validAppointments
      .filter((a) => a.paymentStatus === 'pendente')
      .reduce((acc, curr) => acc + (curr.value || 0), 0);

    // Faturamento Geral Previsto
    const faturamentoGeral = totalPago + totalPendente;

    // Ticket Médio
    const ticketMedio = validAppointments.length > 0 ? faturamentoGeral / validAppointments.length : 0;

    // Faturamento por Serviço
    const serviceRevenueMap = new Map<string, { count: number; total: number }>();
    validAppointments.forEach((a) => {
      const prev = serviceRevenueMap.get(a.service) || { count: 0, total: 0 };
      serviceRevenueMap.set(a.service, {
        count: prev.count + 1,
        total: prev.total + a.value
      });
    });

    const serviceRanking = Array.from(serviceRevenueMap.entries())
      .map(([service, data]) => ({ service, ...data }))
      .sort((a, b) => b.total - a.total);

    return {
      totalPago,
      totalPendente,
      faturamentoGeral,
      ticketMedio,
      serviceRanking,
      totalCount: validAppointments.length
    };
  }, [appointments]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            <span>Fluxo Financeiro & Caixa</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Receitas calculadas a partir dos agendamentos sincronizados do MARQEI.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-xl border border-slate-700">
          {[
            { id: 'mes', label: 'Este Mês' },
            { id: 'semana', label: 'Esta Semana' },
            { id: 'todos', label: 'Todo o Período' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setPeriod(item.id as 'mes' | 'semana' | 'todos')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                period === item.id
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Total Recebido (Caixa)</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
              <CheckCircle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-emerald-400 mt-2">
            R$ {metrics.totalPago.toFixed(2).replace('.', ',')}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Pagamento confirmado</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">A Receber (Pendente)</span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-amber-400 mt-2">
            R$ {metrics.totalPendente.toFixed(2).replace('.', ',')}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Aguardando atendimento</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Faturamento Previsto</span>
            <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-slate-100 mt-2">
            R$ {metrics.faturamentoGeral.toFixed(2).replace('.', ',')}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Total de {metrics.totalCount} atendimentos</span>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">Ticket Médio</span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-black text-purple-300 mt-2">
            R$ {metrics.ticketMedio.toFixed(2).replace('.', ',')}
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">Média por cliente atendida</span>
        </div>
      </div>

      {/* Grid: Ranking de Serviços & Histórico de Lançamentos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ranking de Serviços Mais Lucrativos */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <h3 className="font-bold text-slate-100 text-sm flex items-center gap-2 mb-4">
            <Scissors className="w-4 h-4 text-indigo-400" />
            <span>Serviços Mais Rentáveis</span>
          </h3>

          <div className="space-y-3">
            {metrics.serviceRanking.map((item, idx) => (
              <div key={item.service} className="bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">
                    {idx + 1}. {item.service}
                  </span>
                  <span className="font-bold text-emerald-400">
                    R$ {item.total.toFixed(2).replace('.', ',')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                  <span>{item.count} {item.count === 1 ? 'realizado' : 'realizados'}</span>
                  <span>Média R$ {(item.total / item.count).toFixed(2).replace('.', ',')}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Lançamentos e Histórico */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
          <h3 className="font-bold text-slate-100 text-sm flex items-center gap-2 mb-4">
            <Receipt className="w-4 h-4 text-emerald-400" />
            <span>Últimos Lançamentos de Atendimento</span>
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] font-semibold">
                <tr>
                  <th className="py-2.5 px-3 rounded-l-lg">Data & Hora</th>
                  <th className="py-2.5 px-3">Cliente</th>
                  <th className="py-2.5 px-3">Serviço</th>
                  <th className="py-2.5 px-3">Valor</th>
                  <th className="py-2.5 px-3 rounded-r-lg">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {appointments.slice(0, 8).map((app) => {
                  const client = clientMap.get(app.clientId);
                  const isPaid = app.paymentStatus === 'pago';

                  return (
                    <tr key={app.id} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 px-3 font-mono text-slate-400">
                        {app.date} {app.time}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-200">
                        {client ? client.name : 'Cliente'}
                      </td>
                      <td className="py-3 px-3 text-slate-300">{app.service}</td>
                      <td className="py-3 px-3 font-bold text-slate-100">
                        R$ {app.value.toFixed(2).replace('.', ',')}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            isPaid
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          }`}
                        >
                          {app.paymentStatus}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
