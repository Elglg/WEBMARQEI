import React, { useMemo } from 'react';
import { X } from 'lucide-react';
import { Appointment } from '../types/marqei';
import {
  formatMoney,
  isFinalizedAppointment,
  resolveAppointmentServices
} from '../utils/marqeiUtils';

interface ServiceStatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointments: Appointment[];
}

export const ServiceStatsModal: React.FC<ServiceStatsModalProps> = ({
  isOpen,
  onClose,
  appointments
}) => {
  const rankedServices = useMemo(() => {
    const statsMap = new Map<string, { count: number; total: number }>();
    const seenIds = new Set<string>();

    appointments.forEach((appt) => {
      if (seenIds.has(appt.id)) return;
      seenIds.add(appt.id);
      if (!isFinalizedAppointment(appt)) return;

      const entries = resolveAppointmentServices(appt);
      if (entries.length <= 1) {
        const key = (entries[0]?.name || appt.service || 'Serviço').trim();
        const curr = statsMap.get(key) || { count: 0, total: 0 };
        statsMap.set(key, {
          count: curr.count + 1,
          total: curr.total + (Number(appt.value) || 0)
        });
      } else {
        entries.forEach((entry) => {
          const key = (entry.name || 'Serviço').trim();
          const curr = statsMap.get(key) || { count: 0, total: 0 };
          statsMap.set(key, {
            count: curr.count + 1,
            total: curr.total + (Number(entry.price) || 0)
          });
        });
      }
    });

    return Array.from(statsMap.entries())
      .map(([name, val]) => ({ name, count: val.count, total: val.total }))
      .sort((a, b) => b.count - a.count || b.total - a.total);
  }, [appointments]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[88vh] overflow-y-auto shadow-2xl border border-[#D6D6DC] p-5 sm:p-6">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <h3 className="text-lg font-bold text-[#0F0F12]">Ranking de Serviços</h3>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[#4A4A56] mt-3">
          Serviços mais realizados considerando apenas atendimentos concluídos.
        </p>

        <div className="mt-4 bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100 overflow-hidden">
          {rankedServices.length === 0 ? (
            <div className="p-6 text-center">
              <p className="text-sm font-semibold text-[#0F0F12]">Nenhum serviço finalizado</p>
              <p className="text-xs text-[#4A4A56] mt-1">
                Conclua atendimentos para visualizar o ranking completo.
              </p>
            </div>
          ) : (
            rankedServices.map((srv, idx) => (
              <div key={srv.name} className="p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-7 h-7 rounded-full bg-[#E5F7EC] text-[#0F7838] font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F0F12] truncate">{srv.name}</p>
                    <p className="text-[11px] text-[#4A4A56] tabular-nums">{srv.count} atendimento(s)</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#0F7838] tabular-nums shrink-0">
                  {formatMoney(srv.total)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
