import React, { useMemo, useRef } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  MessageCircle,
  Lock,
  CalendarCheck,
  Trash2,
  BellRing
} from 'lucide-react';
import { Appointment, BlockedTime, Client, Professional } from '../types/marqei';
import {
  addDaysToIsoDate,
  formatDateFullPt,
  formatMoney,
  getTodayIsoDate,
  isFinalizedAppointment,
  normalizePhoneForWhatsApp,
  parseTimeMinutes,
  resolveClientName
} from '../utils/marqeiUtils';

interface MobileAgendaViewProps {
  appointments: Appointment[];
  blockedTimes: BlockedTime[];
  clients: Client[];
  selectedDate: string;
  onDateChange: (date: string) => void;
  onOpenNewAppointment: (initialHour?: string) => void;
  onOpenBlockModal: () => void;
  onSelectAppointment: (app: Appointment) => void;
  onDeleteBlockedTime: (blockedId: string) => Promise<void>;
  hasBusinessAccess?: boolean;
  professionals?: Professional[];
  selectedProfessionalId?: string | null;
  onSelectProfessional?: (id: string | null) => void;
  pendingOnlineRequestsCount?: number;
  onOpenOnlineBookingRequests?: () => void;
}

export const MobileAgendaView: React.FC<MobileAgendaViewProps> = ({
  appointments,
  blockedTimes,
  clients,
  selectedDate,
  onDateChange,
  onOpenNewAppointment,
  onOpenBlockModal,
  onSelectAppointment,
  onDeleteBlockedTime,
  hasBusinessAccess = false,
  professionals = [],
  selectedProfessionalId = null,
  onSelectProfessional,
  pendingOnlineRequestsCount = 0,
  onOpenOnlineBookingRequests
}) => {
  const dateInputRef = useRef<HTMLInputElement>(null);

  const clientMap = useMemo(() => {
    const map = new Map<string, Client>();
    clients.forEach((c) => map.set(c.id, c));
    return map;
  }, [clients]);

  const { dateTitle, dayOfWeek } = useMemo(() => formatDateFullPt(selectedDate), [selectedDate]);

  // 24 horas completas (00:00 às 23:00), idêntico ao AgendaScreen.kt
  const hoursList = useMemo(
    () => Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`),
    []
  );

  const activeProfessionals = useMemo(
    () => professionals.filter((p) => p.active),
    [professionals]
  );

  const profMap = useMemo(() => {
    const map = new Map<string, Professional>();
    professionals.forEach((p) => map.set(p.id, p));
    return map;
  }, [professionals]);

  const dayAppointments = useMemo(() => {
    const seen = new Set<string>();
    return appointments
      .filter((a) => {
        if (a.date !== selectedDate || a.status === 'cancelado' || seen.has(a.id)) return false;
        if (hasBusinessAccess && selectedProfessionalId && a.professionalId !== selectedProfessionalId) {
          return false;
        }
        seen.add(a.id);
        return true;
      })
      .sort((a, b) => parseTimeMinutes(a.time) - parseTimeMinutes(b.time));
  }, [appointments, selectedDate, hasBusinessAccess, selectedProfessionalId]);

  const dayBlocks = useMemo(
    () =>
      blockedTimes
        .filter((b) => b.date === selectedDate)
        .sort((a, b) => parseTimeMinutes(a.startTime) - parseTimeMinutes(b.startTime)),
    [blockedTimes, selectedDate]
  );

  const appointmentsByHour = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    dayAppointments.forEach((app) => {
      const h = (app.time || '09:00').split(':')[0].padStart(2, '0') + ':00';
      const arr = map.get(h) || [];
      arr.push(app);
      map.set(h, arr);
    });
    return map;
  }, [dayAppointments]);

  const blocksByHour = useMemo(() => {
    const map = new Map<string, BlockedTime[]>();
    dayBlocks.forEach((blk) => {
      const h = (blk.startTime || '12:00').split(':')[0].padStart(2, '0') + ':00';
      const arr = map.get(h) || [];
      arr.push(blk);
      map.set(h, arr);
    });
    return map;
  }, [dayBlocks]);

  return (
    <div className="space-y-4 pb-24 relative">
      {/* Top Bar: Visualização Diária + Hoje + Calendário + Bloquear */}
      <div className="flex items-center justify-between px-1 gap-2">
        <h2 className="text-lg font-bold text-[#0F0F12]">Visualização Diária</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenBlockModal}
            className="px-3 py-1.5 rounded-xl bg-[#FFF0E2] text-[#D95500] text-xs font-bold hover:bg-[#ffe3c8] transition cursor-pointer"
          >
            Bloquear
          </button>
          <button
            type="button"
            onClick={() => onDateChange(getTodayIsoDate())}
            title="Ir para hoje"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white border border-[#D6D6DC] text-[#FF7A1A] flex items-center justify-center hover:bg-[#FFF0E2]/40 transition cursor-pointer"
          >
            <CalendarCheck className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => dateInputRef.current?.showPicker?.() || dateInputRef.current?.click()}
            title="Escolher data"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white border border-[#D6D6DC] text-[#0F0F12] flex items-center justify-center hover:bg-gray-50 transition cursor-pointer relative"
          >
            <CalendarIcon className="w-5 h-5" />
            <input
              ref={dateInputRef}
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onDateChange(e.target.value)}
              className="sr-only"
            />
          </button>
        </div>
      </div>

      {/* Date Navigation Card */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#D6D6DC] flex items-center justify-between">
        <button
          type="button"
          onClick={() => onDateChange(addDaysToIsoDate(selectedDate, -1))}
          className="min-h-[40px] min-w-[40px] text-[#FF7A1A] hover:bg-[#FFF0E2] rounded-full flex items-center justify-center transition cursor-pointer"
          aria-label="Dia anterior"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        <button
          type="button"
          onClick={() => dateInputRef.current?.showPicker?.() || dateInputRef.current?.click()}
          className="text-center cursor-pointer px-3"
        >
          <p className="font-bold text-[#0F0F12] text-base">{dateTitle}</p>
          <p className="text-xs text-[#4A4A56] mt-0.5">{dayOfWeek}</p>
        </button>

        <button
          type="button"
          onClick={() => onDateChange(addDaysToIsoDate(selectedDate, 1))}
          className="min-h-[40px] min-w-[40px] text-[#FF7A1A] hover:bg-[#FFF0E2] rounded-full flex items-center justify-center transition cursor-pointer"
          aria-label="Próximo dia"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      </div>

      {/* Solicitações online pendentes */}
      {hasBusinessAccess && pendingOnlineRequestsCount > 0 && onOpenOnlineBookingRequests && (
        <button
          type="button"
          onClick={onOpenOnlineBookingRequests}
          className="w-full p-3.5 rounded-2xl bg-[#FFF0E2] border border-[#FF7A1A] flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#ffe4cc] transition"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <BellRing className="w-4 h-4 text-[#D95500] shrink-0" />
            <span className="text-xs font-bold text-[#8A3400] truncate">
              {pendingOnlineRequestsCount} solicitação(ões) pelo link
            </span>
          </div>
          <span className="text-xs font-bold text-[#D95500] inline-flex items-center gap-0.5 shrink-0">
            <span>Revisar</span>
            <ChevronRight className="w-4 h-4" />
          </span>
        </button>
      )}

      {/* Filtro por Profissional (Plano Business) */}
      {hasBusinessAccess && activeProfessionals.length > 0 && onSelectProfessional && (
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => onSelectProfessional(null)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
              !selectedProfessionalId
                ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                : 'bg-white text-[#26262E] border-[#D6D6DC] hover:bg-gray-50'
            }`}
          >
            Todos
          </button>
          {activeProfessionals.map((prof) => {
            const isSelected = selectedProfessionalId === prof.id;
            return (
              <button
                key={prof.id}
                type="button"
                onClick={() => onSelectProfessional(isSelected ? null : prof.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border inline-flex items-center gap-1.5 transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#0F0F12] text-white border-[#0F0F12]'
                    : 'bg-white text-[#26262E] border-[#D6D6DC] hover:bg-gray-50'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: prof.colorHex || '#FF6B00' }}
                />
                <span>{prof.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Hourly 24h Timeline Card */}
      <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
        {hoursList.map((hourSlot) => {
          const slotAppts = appointmentsByHour.get(hourSlot) || [];
          const slotBlocks = blocksByHour.get(hourSlot) || [];

          return (
            <div key={hourSlot} className="min-h-[64px] flex">
              {/* Hora 00:00 - 23:00 */}
              <button
                type="button"
                onClick={() => onOpenNewAppointment(hourSlot)}
                className="w-16 py-3 px-2 border-r border-gray-100 text-xs font-semibold text-[#26262E] text-center hover:bg-[#FFF0E2]/40 transition cursor-pointer shrink-0 tabular-nums"
                title={`Agendar às ${hourSlot}`}
              >
                {hourSlot}
              </button>

              {/* Conteúdo da faixa de hora */}
              <div
                onClick={() => {
                  if (slotAppts.length === 0 && slotBlocks.length === 0) {
                    onOpenNewAppointment(hourSlot);
                  }
                }}
                className={`flex-1 p-2 flex flex-col justify-center gap-1.5 ${
                  slotAppts.length === 0 && slotBlocks.length === 0
                    ? 'hover:bg-[#F6F6F8] cursor-pointer'
                    : ''
                }`}
              >
                {slotBlocks.map((blk) => (
                  <div
                    key={blk.id}
                    className="rounded-xl bg-[#FFF0E2] border border-[#FF7A1A]/40 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Lock className="w-3.5 h-3.5 text-[#D95500] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#8A3400] truncate">
                          Bloqueado: {blk.reason}
                        </p>
                        <p className="text-[11px] text-[#4A4A56] tabular-nums">
                          {blk.startTime} - {blk.endTime}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteBlockedTime(blk.id);
                      }}
                      className="p-1.5 rounded-lg text-[#C62828] hover:bg-white transition cursor-pointer shrink-0"
                      title="Remover bloqueio"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {slotAppts.map((app) => {
                  const client = clientMap.get(app.clientId);
                  const displayName = resolveClientName(client, app.clientNameSnapshot, app.clientName);
                  const displayPhone = client?.phone || app.clientPhone || '';
                  const cleanWa = normalizePhoneForWhatsApp(displayPhone);
                  const isPaidOrDone = isFinalizedAppointment(app) || app.paymentStatus === 'pago';
                  const assignedProf = app.professionalId ? profMap.get(app.professionalId) : undefined;
                  const assignedProfName = assignedProf?.name || app.professionalNameSnapshot || '';

                  const waHref = cleanWa
                    ? `https://wa.me/${cleanWa}?text=${encodeURIComponent(
                        `Olá ${displayName}! Passando para confirmar seu horário às ${app.time} para ${app.service}.`
                      )}`
                    : '';

                  return (
                    <div
                      key={app.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectAppointment(app);
                      }}
                      className={`rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 border transition cursor-pointer ${
                        isPaidOrDone
                          ? 'bg-[#E5F7EC] border-[#0F7838]/30 hover:bg-[#d6f2e1]'
                          : 'bg-[#FFF0E2] border-[#FF7A1A]/40 hover:bg-[#ffe4cc]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {hasBusinessAccess && assignedProfName && (
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: assignedProf?.colorHex || '#64748B' }}
                            />
                          )}
                          <p className="font-bold text-[#0F0F12] text-xs truncate">
                            {app.time} — {displayName}
                          </p>
                        </div>
                        <p className="text-[11px] text-[#26262E] mt-0.5 truncate tabular-nums">
                          {app.service} · {app.duration || 30} min · {formatMoney(app.value)}
                          {hasBusinessAccess && assignedProfName ? ` · ${assignedProfName}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-[10px] font-bold uppercase ${
                            isPaidOrDone ? 'text-[#0F7838]' : 'text-[#D95500]'
                          }`}
                        >
                          {isPaidOrDone ? 'Pago' : app.paymentStatus === 'parcial' ? 'Parcial' : 'Agendado'}
                        </span>
                        {waHref && (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 text-[#0F7838] hover:bg-white rounded-lg transition"
                            title="Confirmar via WhatsApp"
                          >
                            <MessageCircle className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* FAB Laranja */}
      <button
        type="button"
        onClick={() => onOpenNewAppointment()}
        className="fixed bottom-20 right-6 z-30 w-14 h-14 rounded-full bg-[#FF7A1A] hover:bg-[#D95500] text-white flex items-center justify-center shadow-lg transition transform active:scale-95 cursor-pointer"
        title="Novo Agendamento"
      >
        <Plus className="w-7 h-7 stroke-[2.5]" />
      </button>
    </div>
  );
};
