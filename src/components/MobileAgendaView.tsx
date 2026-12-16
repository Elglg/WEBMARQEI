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
  BellRing,
  Ban
} from 'lucide-react';
import { Appointment, BlockedTime, Client, Professional } from '../types/marqei';
import { StaffAvatar } from './StaffAvatar';
import {
  addDaysToIsoDate,
  formatDateFullPt,
  formatMoney,
  getTodayIsoDate,
  isFinalizedAppointment,
  normalizePhoneForWhatsApp,
  parseTimeMinutes,
  resolveAppointmentProductsTotal,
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
  isReadOnly?: boolean;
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
  onOpenOnlineBookingRequests,
  isReadOnly = false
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

  const HOUR_HEIGHT = 64;

  // Layout de colunas para agendamentos sobrepostos (ex: dois profissionais no mesmo horário)
  const positionedAppointments = useMemo(() => {
    interface TimedItem {
      app: Appointment;
      startMin: number;
      endMin: number;
      durationMin: number;
    }

    const items: TimedItem[] = dayAppointments.map((app) => {
      const startMin = parseTimeMinutes(app.time);
      const durationMin = Math.max(15, Number(app.duration) || 30);
      const visualDurationMin = Math.max(45, durationMin);
      return {
        app,
        startMin,
        endMin: startMin + visualDurationMin,
        durationMin
      };
    });

    items.sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

    const results: Array<TimedItem & { colIndex: number; colCount: number }> = [];
    let cluster: TimedItem[] = [];
    let clusterEnd = -1;

    const flushCluster = (group: TimedItem[]) => {
      if (group.length === 0) return;
      const colEnds: number[] = [];
      const assigned: Array<{ item: TimedItem; colIndex: number }> = [];

      for (const item of group) {
        let placedCol = colEnds.findIndex((end) => end <= item.startMin);
        if (placedCol === -1) {
          placedCol = colEnds.length;
          colEnds.push(item.endMin);
        } else {
          colEnds[placedCol] = item.endMin;
        }
        assigned.push({ item, colIndex: placedCol });
      }

      const colCount = Math.max(1, colEnds.length);
      for (const entry of assigned) {
        results.push({
          ...entry.item,
          colIndex: entry.colIndex,
          colCount
        });
      }
    };

    for (const item of items) {
      if (cluster.length === 0 || item.startMin < clusterEnd) {
        cluster.push(item);
        clusterEnd = Math.max(clusterEnd, item.endMin);
      } else {
        flushCluster(cluster);
        cluster = [item];
        clusterEnd = item.endMin;
      }
    }
    flushCluster(cluster);

    return results;
  }, [dayAppointments]);

  return (
    <div className="space-y-4 pb-24 relative">
      {/* Top Bar: Visualização Diária + Hoje + Calendário (idêntico ao mobile) */}
      <div className="flex items-center justify-between px-1 gap-2">
        <h2 className="text-lg font-bold text-[#0F0F12]">Visualização Diária</h2>
        <div className="flex items-center gap-1.5">
          {!isReadOnly && (
            <button
              type="button"
              onClick={onOpenBlockModal}
              title="Bloquear horário"
              className="h-9 px-2.5 rounded-xl bg-[#FFF0E2]/80 text-[#D95500] text-xs font-bold inline-flex items-center gap-1 hover:bg-[#ffe3c8] transition cursor-pointer"
            >
              <Ban className="w-4 h-4" />
              <span className="hidden sm:inline">Bloquear</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onDateChange(getTodayIsoDate())}
            title="Ir para hoje"
            className="h-9 w-9 rounded-xl text-[#FF7A1A] flex items-center justify-center hover:bg-[#FFF0E2]/70 transition cursor-pointer"
          >
            <CalendarCheck className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => dateInputRef.current?.showPicker?.() || dateInputRef.current?.click()}
            title="Escolher data"
            className="h-9 w-9 rounded-xl text-[#0F0F12] flex items-center justify-center hover:bg-white transition cursor-pointer relative"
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
      {!isReadOnly && hasBusinessAccess && pendingOnlineRequestsCount > 0 && onOpenOnlineBookingRequests && (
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
      {!isReadOnly && hasBusinessAccess && activeProfessionals.length > 0 && onSelectProfessional && (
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
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border inline-flex items-center gap-1.5 transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#0F0F12] text-white border-[#0F0F12]'
                    : 'bg-white text-[#26262E] border-[#D6D6DC] hover:bg-gray-50'
                }`}
              >
                <StaffAvatar
                  name={prof.name}
                  photoBase64={prof.photoBase64}
                  colorHex={prof.colorHex}
                  size="xs"
                />
                <span>{prof.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Grade Proporcional 24h (idêntica ao AgendaScreen.kt do mobile) */}
      <div className="bg-white rounded-2xl border border-[#D6D6DC] overflow-hidden flex">
        {/* Coluna de Horários 00:00 - 23:00 */}
        <div className="w-16 shrink-0 border-r border-gray-100 divide-y divide-gray-100">
          {hoursList.map((hourSlot) => (
            <button
              key={hourSlot}
              type="button"
              disabled={isReadOnly}
              onClick={() => !isReadOnly && onOpenNewAppointment(hourSlot)}
              style={{ height: `${HOUR_HEIGHT}px` }}
              className={`w-full px-2 pt-2.5 text-xs font-semibold text-[#26262E] flex items-start justify-center transition tabular-nums ${
                isReadOnly ? 'cursor-default' : 'hover:bg-[#FFF0E2]/40 cursor-pointer'
              }`}
              title={isReadOnly ? hourSlot : `Agendar às ${hourSlot}`}
            >
              {hourSlot}
            </button>
          ))}
        </div>

        {/* Área da Timeline Proporcional */}
        <div
          className="flex-1 relative"
          style={{ height: `${hoursList.length * HOUR_HEIGHT}px` }}
        >
          {/* Linhas e faixas clicáveis das 24 horas */}
          <div className="absolute inset-0 divide-y divide-gray-100">
            {hoursList.map((hourSlot) => (
              <button
                key={hourSlot}
                type="button"
                disabled={isReadOnly}
                onClick={() => !isReadOnly && onOpenNewAppointment(hourSlot)}
                style={{ height: `${HOUR_HEIGHT}px` }}
                className={`w-full block text-left transition ${
                  isReadOnly ? 'cursor-default' : 'hover:bg-[#F6F6F8]/80 cursor-pointer'
                }`}
                aria-label={`Horário ${hourSlot}`}
              />
            ))}
          </div>

          {/* Bloqueios de Horário proporcionais */}
          {dayBlocks.map((blk) => {
            const startMin = parseTimeMinutes(blk.startTime);
            const endMin = Math.max(startMin + 20, parseTimeMinutes(blk.endTime));
            const topPx = (startMin / 60) * HOUR_HEIGHT + 2;
            const heightPx = Math.max(36, ((endMin - startMin) / 60) * HOUR_HEIGHT - 4);

            return (
              <div
                key={blk.id}
                style={{ top: `${topPx}px`, height: `${heightPx}px` }}
                className="absolute left-1.5 right-1.5 z-10 rounded-xl bg-[#FFF0E2]/95 border border-dashed border-[#FF7A1A]/70 px-3 py-2 flex items-start justify-between gap-2 shadow-xs overflow-hidden"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <Lock className="w-3.5 h-3.5 text-[#D95500] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#8A3400] truncate">
                      Bloqueado: {blk.reason}
                    </p>
                    <p className="text-[11px] text-[#4A4A56] tabular-nums">
                      {blk.startTime} - {blk.endTime}
                    </p>
                  </div>
                </div>
                {!isReadOnly && (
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
                )}
              </div>
            );
          })}

          {/* Cartões de Agendamento proporcionais à duração */}
          {positionedAppointments.map(({ app, startMin, durationMin, colIndex, colCount }) => {
            const client = clientMap.get(app.clientId);
            const displayName = resolveClientName(client, app.clientNameSnapshot, app.clientName);
            const displayPhone = client?.phone || app.clientPhone || '';
            const cleanWa = normalizePhoneForWhatsApp(displayPhone);
            const isPaidOrDone = isFinalizedAppointment(app) || app.paymentStatus === 'pago';
            const isPartial = !isPaidOrDone && app.paymentStatus === 'parcial';
            const assignedProf = app.professionalId ? profMap.get(app.professionalId) : undefined;
            const assignedProfName = assignedProf?.name || app.professionalNameSnapshot || '';

            const topPx = (startMin / 60) * HOUR_HEIGHT + 2;
            const rawHeightPx = (durationMin / 60) * HOUR_HEIGHT - 4;
            const maxPossibleHeight = Math.max(42, hoursList.length * HOUR_HEIGHT - topPx - 2);
            const heightPx = Math.min(maxPossibleHeight, Math.max(46, rawHeightPx));
            const isCompact = heightPx < 58;

            const leftStyle =
              colCount === 1
                ? '6px'
                : `calc(${(colIndex / colCount) * 100}% + 4px)`;
            const widthStyle =
              colCount === 1
                ? 'calc(100% - 12px)'
                : `calc(${100 / colCount}% - 8px)`;

            const statusLabel = isPaidOrDone
              ? 'Pago'
              : isPartial
              ? 'Parcial'
              : 'Pendente';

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
                style={{
                  top: `${topPx}px`,
                  height: `${heightPx}px`,
                  left: leftStyle,
                  width: widthStyle
                }}
                className={`absolute z-20 rounded-2xl px-3.5 ${
                  isCompact ? 'py-1.5' : 'py-2.5'
                } flex items-start justify-between gap-2 shadow-md transition cursor-pointer overflow-hidden ${
                  isPaidOrDone
                    ? 'bg-[#0F7838] hover:bg-[#0c652f] text-white'
                    : 'bg-[#FF7A1A] hover:bg-[#eb6b0e] text-white'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {hasBusinessAccess && assignedProfName && (
                      <StaffAvatar
                        name={assignedProfName}
                        photoBase64={assignedProf?.photoBase64}
                        colorHex={assignedProf?.colorHex || '#FFFFFF'}
                        size="xs"
                        ringColor="rgba(255,255,255,0.9)"
                      />
                    )}
                    <p className="font-bold text-white text-xs sm:text-sm leading-snug truncate">
                      {displayName} · {app.service}
                    </p>
                  </div>

                  <p className="text-[11px] sm:text-xs text-white/95 font-medium leading-snug truncate tabular-nums mt-0.5">
                    {app.time} ({durationMin} min) · {formatMoney(app.value)}
                    {resolveAppointmentProductsTotal(app) > 0 ? ' (+ prod.)' : ''} · {statusLabel}
                  </p>

                  {!isCompact && hasBusinessAccess && assignedProfName && !selectedProfessionalId && (
                    <p className="text-[10px] text-white/85 font-semibold truncate mt-1">
                      Profissional: {assignedProfName}
                    </p>
                  )}
                </div>

                {waHref && (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white transition shrink-0"
                    title="Confirmar via WhatsApp"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* FAB Laranja (apenas modo dono) */}
      {!isReadOnly && (
        <button
          type="button"
          onClick={() => onOpenNewAppointment()}
          className="fixed bottom-20 right-6 z-30 w-14 h-14 rounded-full bg-[#FF7A1A] hover:bg-[#D95500] text-white flex items-center justify-center shadow-lg transition transform active:scale-95 cursor-pointer"
          title="Novo Agendamento"
        >
          <Plus className="w-7 h-7 stroke-[2.5]" />
        </button>
      )}
    </div>
  );
};
