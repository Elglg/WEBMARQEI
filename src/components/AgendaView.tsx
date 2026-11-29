import React, { useState, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  MessageCircle,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  Filter,
  Plus,
  Trash2,
  Check,
  MoreVertical,
  Scissors
} from 'lucide-react';
import { Appointment, Client, AppointmentStatus, PaymentStatus } from '../types/marqei';

interface AgendaViewProps {
  appointments: Appointment[];
  clients: Client[];
  selectedDate: string;
  onDateChange: (date: string) => void;
  onOpenNewAppointment: () => void;
  onUpdateStatus: (appointmentId: string, status: AppointmentStatus) => void;
  onTogglePayment: (appointmentId: string, currentStatus: PaymentStatus, value: number) => void;
  onDeleteAppointment: (appointmentId: string) => void;
}

export const AgendaView: React.FC<AgendaViewProps> = ({
  appointments,
  clients,
  selectedDate,
  onDateChange,
  onOpenNewAppointment,
  onUpdateStatus,
  onTogglePayment,
  onDeleteAppointment
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('todos');

  // Mapeamento rápido de cliente por ID
  const clientMap = useMemo(() => {
    const map = new Map<string, Client>();
    clients.forEach((c) => map.set(c.id, c));
    return map;
  }, [clients]);

  // Agendamentos filtrados pela data selecionada
  const dayAppointments = useMemo(() => {
    return appointments
      .filter((app) => app.date === selectedDate)
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [appointments, selectedDate]);

  // Agendamentos com filtro de status aplicado
  const filteredAppointments = useMemo(() => {
    if (filterStatus === 'todos') return dayAppointments;
    return dayAppointments.filter((app) => app.status === filterStatus);
  }, [dayAppointments, filterStatus]);

  // Métricas do dia selecionado
  const metrics = useMemo(() => {
    const total = dayAppointments.length;
    const confirmados = dayAppointments.filter((a) => a.status === 'confirmado').length;
    const concluidos = dayAppointments.filter((a) => a.status === 'concluido').length;
    const cancelados = dayAppointments.filter((a) => a.status === 'cancelado').length;
    
    // Faturamento previsto (exclui cancelados)
    const faturamentoPrevisto = dayAppointments
      .filter((a) => a.status !== 'cancelado')
      .reduce((acc, curr) => acc + (curr.value || 0), 0);

    // Faturamento já recebido
    const faturamentoRecebido = dayAppointments
      .filter((a) => a.paymentStatus === 'pago')
      .reduce((acc, curr) => acc + (curr.paidValue || curr.value || 0), 0);

    return { total, confirmados, concluidos, cancelados, faturamentoPrevisto, faturamentoRecebido };
  }, [dayAppointments]);

  // Navegação de dias
  const handlePrevDay = () => {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    onDateChange(d.toISOString().split('T')[0]);
  };

  const handleNextDay = () => {
    const d = new Date(selectedDate + 'T12:00:00');
    d.setDate(d.getDate() + 1);
    onDateChange(d.toISOString().split('T')[0]);
  };

  const handleToday = () => {
    onDateChange(new Date().toISOString().split('T')[0]);
  };

  // Formatação de data em Português
  const formattedDate = useMemo(() => {
    try {
      const [year, month, day] = selectedDate.split('-').map(Number);
      const dateObj = new Date(year, month - 1, day);
      return dateObj.toLocaleDateString('pt-BR', {
        weekday: 'long',
        day: '2-digit',
        month: 'long',
        year: 'numeric'
      });
    } catch {
      return selectedDate;
    }
  }, [selectedDate]);

  // Gerador de link do WhatsApp para lembrete
  const getWhatsAppLink = (clientPhone: string, clientName: string, time: string, service: string) => {
    const cleanPhone = clientPhone.replace(/\D/g, '');
    const message = encodeURIComponent(
      `Olá ${clientName}! Passando para confirmar seu horário hoje às ${time} para ${service} no MARQEI. Qualquer dúvida estou à disposição!`
    );
    return `https://wa.me/${cleanPhone}?text=${message}`;
  };

  const getStatusBadge = (status: AppointmentStatus) => {
    switch (status) {
      case 'confirmado':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3" /> Confirmado
          </span>
        );
      case 'concluido':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            <Check className="w-3 h-3" /> Concluído
          </span>
        );
      case 'cancelado':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
            <XCircle className="w-3 h-3" /> Cancelado
          </span>
        );
      case 'agendado':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Clock className="w-3 h-3" /> Agendado
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Controls: Date Navigator & Metrics */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Seletor de Data */}
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrevDay}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
              title="Dia anterior"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-800/80 rounded-xl border border-slate-700/60">
              <CalendarIcon className="w-4 h-4 text-indigo-400" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => onDateChange(e.target.value)}
                className="bg-transparent text-slate-100 font-semibold text-sm focus:outline-none cursor-pointer"
              />
            </div>
            <button
              onClick={handleNextDay}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
              title="Próximo dia"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              onClick={handleToday}
              className="px-3 py-2 text-xs font-semibold bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600/30 rounded-xl border border-indigo-500/30 transition cursor-pointer"
            >
              Hoje
            </button>
          </div>

          <div className="text-right">
            <p className="text-sm font-semibold capitalize text-slate-200">{formattedDate}</p>
            <p className="text-xs text-slate-400">
              {metrics.total} {metrics.total === 1 ? 'agendamento' : 'agendamentos'} para este dia
            </p>
          </div>
        </div>

        {/* Resumo Financeiro e Operacional do Dia */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-800">
          <div className="bg-slate-950/60 border border-slate-800/60 rounded-xl p-3">
            <p className="text-xs text-slate-400 font-medium">Agendados</p>
            <p className="text-xl font-bold text-slate-100 mt-1">{metrics.total}</p>
            <p className="text-[11px] text-emerald-400 mt-0.5">{metrics.confirmados} confirmados</p>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/60 rounded-xl p-3">
            <p className="text-xs text-slate-400 font-medium">Concluídos</p>
            <p className="text-xl font-bold text-blue-400 mt-1">{metrics.concluidos}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">{metrics.cancelados} cancelados</p>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/60 rounded-xl p-3">
            <p className="text-xs text-slate-400 font-medium">Previsto no Dia</p>
            <p className="text-xl font-bold text-slate-100 mt-1">
              R$ {metrics.faturamentoPrevisto.toFixed(2).replace('.', ',')}
            </p>
            <p className="text-[11px] text-indigo-400 mt-0.5">Total dos horários</p>
          </div>

          <div className="bg-slate-950/60 border border-slate-800/60 rounded-xl p-3">
            <p className="text-xs text-slate-400 font-medium">Já Recebido</p>
            <p className="text-xl font-bold text-emerald-400 mt-1">
              R$ {metrics.faturamentoRecebido.toFixed(2).replace('.', ',')}
            </p>
            <p className="text-[11px] text-emerald-400/80 mt-0.5">Pagamento confirmado</p>
          </div>
        </div>
      </div>

      {/* Filter and View Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Status Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { id: 'todos', label: 'Todos' },
            { id: 'confirmado', label: 'Confirmados' },
            { id: 'agendado', label: 'Agendados' },
            { id: 'concluido', label: 'Concluídos' },
            { id: 'cancelado', label: 'Cancelados' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setFilterStatus(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                filterStatus === item.id
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700/80'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          onClick={onOpenNewAppointment}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg shadow transition cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Agendar Horário</span>
        </button>
      </div>

      {/* Lista de Agendamentos */}
      {filteredAppointments.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-12 text-center">
          <Clock className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-200">Nenhum agendamento para este filtro</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            {dayAppointments.length === 0
              ? 'Você não tem nenhum horário marcado para esta data. Clique no botão abaixo para agendar.'
              : 'Nenhum agendamento corresponde ao filtro selecionado.'}
          </p>
          <button
            onClick={onOpenNewAppointment}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Agendamento</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredAppointments.map((app) => {
            const client = clientMap.get(app.clientId);
            const isPaid = app.paymentStatus === 'pago';

            return (
              <div
                key={app.id}
                className="bg-slate-900 border border-slate-800 hover:border-slate-750 rounded-2xl p-4 sm:p-5 shadow-sm transition flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {/* Time & Client Info */}
                <div className="flex items-start gap-4">
                  <div className="bg-slate-800 border border-slate-700/80 rounded-xl p-2.5 text-center min-w-[70px]">
                    <span className="text-base font-bold text-slate-100 block">{app.time}</span>
                    <span className="text-[10px] text-slate-400 font-medium block">{app.duration} min</span>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-slate-100 text-sm">
                        {client ? client.name : 'Cliente Cadastrado'}
                      </h4>
                      {client?.type && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] uppercase font-bold bg-slate-800 text-slate-300 border border-slate-700">
                          {client.type}
                        </span>
                      )}
                      {getStatusBadge(app.status)}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-slate-400">
                      <span className="flex items-center gap-1 font-medium text-slate-200">
                        <Scissors className="w-3.5 h-3.5 text-indigo-400" />
                        {app.service}
                      </span>
                      <span>•</span>
                      <span className="font-semibold text-slate-200">
                        R$ {app.value.toFixed(2).replace('.', ',')}
                      </span>
                      {app.notes && (
                        <>
                          <span>•</span>
                          <span className="text-slate-400 italic">"{app.notes}"</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions & WhatsApp Contact */}
                <div className="flex flex-wrap items-center gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-slate-800">
                  {/* WhatsApp Quick Message */}
                  {client?.phone && (
                    <a
                      href={getWhatsAppLink(client.phone, client.name, app.time, app.service)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-lg transition"
                      title="Enviar confirmação pelo WhatsApp"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}

                  {/* Payment Toggle */}
                  <button
                    onClick={() => onTogglePayment(app.id, app.paymentStatus, app.value)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition cursor-pointer ${
                      isPaid
                        ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-750 border-slate-700'
                    }`}
                  >
                    <DollarSign className="w-3.5 h-3.5" />
                    <span>{isPaid ? 'Pago' : 'Marcar Pago'}</span>
                  </button>

                  {/* Quick Status Select */}
                  <select
                    value={app.status}
                    onChange={(e) => onUpdateStatus(app.id, e.target.value as AppointmentStatus)}
                    className="bg-slate-800 text-slate-200 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs font-medium focus:outline-none cursor-pointer"
                  >
                    <option value="agendado">Agendado</option>
                    <option value="confirmado">Confirmado</option>
                    <option value="concluido">Concluído</option>
                    <option value="cancelado">Cancelado</option>
                  </select>

                  {/* Delete Button (with tombstone protection) */}
                  <button
                    onClick={() => {
                      if (window.confirm(`Deseja remover o agendamento de ${client?.name || 'cliente'}?`)) {
                        onDeleteAppointment(app.id);
                      }
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition cursor-pointer"
                    title="Remover agendamento"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
