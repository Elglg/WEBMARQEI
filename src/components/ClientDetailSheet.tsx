import React, { useMemo, useState } from 'react';
import {
  X,
  MessageCircle,
  Pencil,
  CalendarPlus,
  Archive,
  RotateCcw,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import { Appointment, Client, Transaction } from '../types/marqei';
import {
  calculateAge,
  calculateClientProfileStats,
  formatClientMetaDate,
  formatDateDisplay,
  formatMoney,
  isBirthdayToday,
  isFinalizedAppointment,
  isFutureAppointment,
  normalizePhoneForWhatsApp,
  resolveClientClassificationType,
  resolveClientSinceDate
} from '../utils/marqeiUtils';

interface ClientDetailSheetProps {
  isOpen: boolean;
  onClose: () => void;
  client: Client | null;
  appointments: Appointment[];
  transactions: Transaction[];
  onEditClient: (client: Client) => void;
  onNewAppointmentForClient: (client: Client) => void;
  onSelectAppointment: (appointment: Appointment) => void;
  onArchiveClient: (clientId: string) => Promise<void>;
  onRestoreClient: (clientId: string) => Promise<void>;
  onDeleteClient: (clientId: string, clientName: string) => Promise<void>;
}

export const ClientDetailSheet: React.FC<ClientDetailSheetProps> = ({
  isOpen,
  onClose,
  client,
  appointments,
  transactions,
  onEditClient,
  onNewAppointmentForClient,
  onSelectAppointment,
  onArchiveClient,
  onRestoreClient,
  onDeleteClient
}) => {
  const [confirmMode, setConfirmMode] = useState<'none' | 'archive' | 'delete'>('none');
  const [isBusy, setIsBusy] = useState(false);

  const clientAppointments = useMemo(() => {
    if (!client) return [];
    const seen = new Set<string>();
    return appointments
      .filter((a) => {
        if (a.clientId !== client.id || seen.has(a.id)) return false;
        seen.add(a.id);
        return true;
      })
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }, [appointments, client]);

  const stats = useMemo(() => {
    if (!client) return { finalizedCount: 0, totalSpent: 0, averageTicket: 0, lastVisitIsoDate: null };
    return calculateClientProfileStats(client.id, appointments);
  }, [client, appointments]);

  const deletionImpact = useMemo(() => {
    if (!client) return { totalAppts: 0, activeAppts: 0, txCount: 0 };
    const totalAppts = clientAppointments.length;
    const activeAppts = clientAppointments.filter((a) => a.status !== 'cancelado').length;
    const txCount = transactions.filter((t) => t.clientId === client.id).length;
    return { totalAppts, activeAppts, txCount };
  }, [client, clientAppointments, transactions]);

  if (!isOpen || !client) return null;

  const clientType = resolveClientClassificationType(client, appointments);
  const sinceDate = resolveClientSinceDate(client);
  const lastVisit = stats.lastVisitIsoDate || client.customLastVisit || null;
  const cleanPhone = normalizePhoneForWhatsApp(client.phone);
  const birthdayToday = isBirthdayToday(client.birthday);
  const age = calculateAge(client.birthday);

  const whatsappChatUrl = cleanPhone ? `https://wa.me/${cleanPhone}` : undefined;
  const birthdayWhatsAppUrl = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
        `Olá ${client.name}! Feliz aniversário! Que o seu dia seja maravilhoso e cheio de alegria!`
      )}`
    : undefined;

  const handleArchive = async () => {
    setIsBusy(true);
    try {
      await onArchiveClient(client.id);
      setConfirmMode('none');
      onClose();
    } finally {
      setIsBusy(false);
    }
  };

  const handleRestore = async () => {
    setIsBusy(true);
    try {
      await onRestoreClient(client.id);
      onClose();
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeletePermanent = async () => {
    setIsBusy(true);
    try {
      await onDeleteClient(client.id, client.name);
      setConfirmMode('none');
      onClose();
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl border border-[#D6D6DC]">
        <div className="sticky top-0 bg-white/95 backdrop-blur-xs z-20 px-5 pt-4 pb-3 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center font-bold text-base shrink-0">
              {client.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#0F0F12] truncate">{client.name}</h2>
              <div className="flex items-center gap-1.5 text-xs text-[#4A4A56] mt-0.5">
                <span className={clientType === 'recorrente' ? 'text-[#0F7838] font-semibold' : 'text-[#D95500] font-semibold'}>
                  {clientType === 'recorrente' ? 'Recorrente' : 'Novo'}
                </span>
                {client.archived && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#C62828] font-semibold">Arquivado</span>
                  </>
                )}
                {client.phone && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums truncate">{client.phone}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center transition cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {birthdayToday && (
            <div className="bg-[#FFF0E2] border border-[#FF7A1A]/30 rounded-2xl p-3.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#D95500]">Aniversariante de hoje</p>
                <p className="text-xs text-[#26262E] mt-0.5">
                  {age !== null ? `Completando ${age} anos hoje.` : 'Fazendo aniversário hoje.'}
                </p>
              </div>
              {birthdayWhatsAppUrl && (
                <a
                  href={birthdayWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2 rounded-xl bg-[#0F7838] hover:bg-[#094820] text-white text-xs font-bold whitespace-nowrap transition"
                >
                  Parabenizar
                </a>
              )}
            </div>
          )}

          {/* 3 Stat Cards */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-[#F6F6F8] rounded-2xl p-3 border border-[#D6D6DC]/60">
              <p className="text-[11px] font-medium text-[#4A4A56]">Visitas</p>
              <p className="text-base font-bold text-[#0F0F12] mt-0.5 tabular-nums">{stats.finalizedCount}</p>
            </div>
            <div className="bg-[#F6F6F8] rounded-2xl p-3 border border-[#D6D6DC]/60">
              <p className="text-[11px] font-medium text-[#4A4A56]">Total gasto</p>
              <p className="text-sm font-bold text-[#0F7838] mt-0.5 tabular-nums">{formatMoney(stats.totalSpent)}</p>
            </div>
            <div className="bg-[#F6F6F8] rounded-2xl p-3 border border-[#D6D6DC]/60">
              <p className="text-[11px] font-medium text-[#4A4A56]">Ticket médio</p>
              <p className="text-sm font-bold text-[#0F0F12] mt-0.5 tabular-nums">{formatMoney(stats.averageTicket)}</p>
            </div>
          </div>

          {/* Cliente desde / Última visita */}
          <div className="bg-[#F6F6F8] rounded-2xl p-3.5 border border-[#D6D6DC]/60 grid grid-cols-2 divide-x divide-[#D6D6DC]">
            <div className="pr-3">
              <p className="text-[11px] text-[#4A4A56] font-medium">Cliente desde</p>
              <p className="text-xs font-semibold text-[#0F0F12] mt-0.5">
                {sinceDate ? formatClientMetaDate(sinceDate) : 'Recente'}
              </p>
            </div>
            <div className="pl-3">
              <p className="text-[11px] text-[#4A4A56] font-medium">Última visita</p>
              <p className="text-xs font-semibold text-[#0F0F12] mt-0.5">
                {lastVisit ? formatClientMetaDate(lastVisit) : 'Sem visita'}
              </p>
            </div>
          </div>

          {/* Action Row */}
          <div className="grid grid-cols-3 gap-2">
            {whatsappChatUrl ? (
              <a
                href={whatsappChatUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-3 py-2 rounded-xl bg-[#0F7838] hover:bg-[#094820] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="min-h-[42px] px-3 py-2 rounded-xl bg-gray-100 text-gray-400 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Sem fone</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onEditClient(client)}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-white hover:bg-gray-50 border border-[#D6D6DC] text-[#0F0F12] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Editar</span>
            </button>

            <button
              type="button"
              onClick={() => onNewAppointmentForClient(client)}
              disabled={Boolean(client.archived)}
              className="min-h-[42px] px-3 py-2 rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Agendar</span>
            </button>
          </div>

          {client.notes && (
            <div className="bg-[#F6F6F8] rounded-2xl p-3.5 border border-[#D6D6DC]/60">
              <p className="text-[11px] font-bold text-[#4A4A56]">Observações</p>
              <p className="text-xs text-[#0F0F12] mt-1">{client.notes}</p>
            </div>
          )}

          {/* Histórico de atendimentos */}
          <div>
            <h3 className="text-sm font-bold text-[#0F0F12] mb-2">Histórico de atendimentos</h3>
            <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
              {clientAppointments.length === 0 ? (
                <p className="p-4 text-xs text-[#4A4A56] text-center">Nenhum atendimento registrado ainda.</p>
              ) : (
                clientAppointments.map((appt) => {
                  const finalized = isFinalizedAppointment(appt);
                  const future = isFutureAppointment(appt);
                  const cancelled = appt.status === 'cancelado';
                  const statusLabel = cancelled
                    ? 'Cancelado'
                    : finalized
                    ? 'Concluído'
                    : future
                    ? 'Agendado'
                    : 'Pendente';
                  const statusColor = cancelled
                    ? 'text-[#C62828]'
                    : finalized
                    ? 'text-[#0F7838]'
                    : 'text-[#D95500]';

                  return (
                    <button
                      key={appt.id}
                      type="button"
                      onClick={() => onSelectAppointment(appt)}
                      className="w-full p-3.5 flex items-center justify-between text-left hover:bg-[#F6F6F8] transition cursor-pointer"
                    >
                      <div className="min-w-0 pr-2">
                        <p className="text-xs font-bold text-[#0F0F12] truncate">{appt.service}</p>
                        <p className="text-[11px] text-[#4A4A56] mt-0.5 tabular-nums">
                          {formatDateDisplay(appt.date)} · {appt.time}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold text-[#0F0F12] tabular-nums">{formatMoney(appt.value)}</p>
                        <p className={`text-[11px] font-semibold mt-0.5 ${statusColor}`}>{statusLabel}</p>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Archive / Restore / Delete Controls */}
          <div className="pt-2 border-t border-gray-100 space-y-2">
            {confirmMode === 'none' && (
              <div className="grid grid-cols-2 gap-2.5">
                {client.archived ? (
                  <button
                    type="button"
                    onClick={handleRestore}
                    disabled={isBusy}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-[#E5F7EC] hover:bg-[#d1f0dd] text-[#094820] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Restaurar cliente</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmMode('archive')}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-[#FFF0E2] hover:bg-[#ffe3c8] text-[#8A3400] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Archive className="w-4 h-4" />
                    <span>Arquivar</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setConfirmMode('delete')}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#FDE8E8] hover:bg-[#fbd5d5] text-[#C62828] text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Excluir</span>
                </button>
              </div>
            )}

            {confirmMode === 'archive' && (
              <div className="p-3.5 rounded-2xl bg-[#FFF0E2] border border-[#FF7A1A]/30 space-y-2.5">
                <p className="text-xs font-bold text-[#0F0F12]">Arquivar cliente?</p>
                <p className="text-xs text-[#26262E]">
                  O cliente sai da lista ativa, mas todos os agendamentos e lançamentos financeiros são preservados.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmMode('none')}
                    className="px-3 py-1.5 text-xs font-semibold text-[#4A4A56] hover:bg-white rounded-lg cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={handleArchive}
                    disabled={isBusy}
                    className="px-4 py-1.5 text-xs font-bold bg-[#FF7A1A] text-white rounded-lg cursor-pointer"
                  >
                    {isBusy ? 'Arquivando...' : 'Arquivar'}
                  </button>
                </div>
              </div>
            )}

            {confirmMode === 'delete' && (
              <div className="p-3.5 rounded-2xl bg-[#FDE8E8] border border-[#C62828]/30 space-y-2.5">
                <div className="flex items-center gap-2 text-[#C62828]">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <p className="text-xs font-bold">Excluir cliente definitivamente?</p>
                </div>
                <p className="text-xs text-[#26262E]">
                  Vínculos detectados: {deletionImpact.totalAppts} agendamento(s) ({deletionImpact.activeAppts} ativo(s)) e{' '}
                  {deletionImpact.txCount} lançamento(s) financeiro(s). O histórico preservará o nome &quot;{client.name}&quot;.
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmMode('none')}
                    className="px-3 py-1.5 text-xs font-semibold text-[#4A4A56] hover:bg-white rounded-lg cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={handleDeletePermanent}
                    disabled={isBusy}
                    className="px-4 py-1.5 text-xs font-bold bg-[#C62828] text-white rounded-lg cursor-pointer"
                  >
                    {isBusy ? 'Excluindo...' : 'Excluir definitivamente'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
