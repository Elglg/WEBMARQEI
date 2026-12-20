import React, { useState, useEffect } from 'react';
import { X, Ban, Calendar, Clock, Trash2 } from 'lucide-react';
import { BlockedTime } from '../types/marqei';
import { parseTimeMinutes } from '../utils/marqeiUtils';
import { ErrorPopupToast } from './ErrorPopupToast';

interface BlockTimeModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDate: string;
  blockedTimes: BlockedTime[];
  onSaveBlock: (data: { date: string; startTime: string; endTime: string; reason: string }) => Promise<void>;
  onDeleteBlock: (id: string) => Promise<void>;
}

export const BlockTimeModal: React.FC<BlockTimeModalProps> = ({
  isOpen,
  onClose,
  initialDate,
  blockedTimes,
  onSaveBlock,
  onDeleteBlock
}) => {
  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState('12:00');
  const [endTime, setEndTime] = useState('13:00');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setDate(initialDate);
    setError('');
  }, [initialDate, isOpen]);

  if (!isOpen) return null;

  const dayBlocks = blockedTimes.filter((b) => b.date === date);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!date || !startTime || !endTime) {
      setError('Preencha data e horários.');
      return;
    }
    if (parseTimeMinutes(endTime) <= parseTimeMinutes(startTime)) {
      setError('O horário final deve ser após o inicial.');
      return;
    }
    setIsSaving(true);
    try {
      await onSaveBlock({
        date,
        startTime,
        endTime,
        reason: reason.trim() || 'Horário bloqueado'
      });
      setReason('');
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível bloquear o horário. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <ErrorPopupToast message={error} onClose={() => setError('')} />

      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl border border-[#D6D6DC] p-5 sm:p-6">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <h3 className="text-lg font-bold text-[#0F0F12] flex items-center gap-2">
            <Ban className="w-5 h-5 text-[#FF7A1A]" />
            <span>Bloquear horário</span>
          </h3>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1">Data</label>
            <div
              className={`flex items-center gap-2 bg-[#F6F6F8] rounded-xl px-3 py-2.5 ${
                error && !date ? 'border-2 border-[#C62828]' : 'border border-[#D6D6DC]'
              }`}
            >
              <Calendar className="w-4 h-4 text-[#FF7A1A]" />
              <input
                type="date"
                required
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (error) setError('');
                }}
                className="w-full bg-transparent text-sm font-semibold text-[#0F0F12] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#26262E] mb-1">Início</label>
              <div
                className={`flex items-center gap-2 bg-[#F6F6F8] rounded-xl px-3 py-2.5 ${
                  error ? 'border-2 border-[#C62828]' : 'border border-[#D6D6DC]'
                }`}
              >
                <Clock className="w-4 h-4 text-[#FF7A1A]" />
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => {
                    setStartTime(e.target.value);
                    if (error) setError('');
                  }}
                  className="w-full bg-transparent text-sm font-semibold text-[#0F0F12] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#26262E] mb-1">Fim</label>
              <div
                className={`flex items-center gap-2 bg-[#F6F6F8] rounded-xl px-3 py-2.5 ${
                  error ? 'border-2 border-[#C62828]' : 'border border-[#D6D6DC]'
                }`}
              >
                <Clock className="w-4 h-4 text-[#FF7A1A]" />
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => {
                    setEndTime(e.target.value);
                    if (error) setError('');
                  }}
                  className="w-full bg-transparent text-sm font-semibold text-[#0F0F12] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1">Motivo (opcional)</label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex: Almoço, Médico, Folga..."
              className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
            />
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full min-h-[46px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm transition cursor-pointer disabled:opacity-50"
          >
            {isSaving ? 'Bloqueando...' : 'Bloquear Horário'}
          </button>
        </form>

        {dayBlocks.length > 0 && (
          <div className="mt-5 pt-4 border-t border-gray-100">
            <p className="text-xs font-bold text-[#4A4A56] mb-2">Bloqueios neste dia</p>
            <div className="space-y-2">
              {dayBlocks.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl bg-[#FFF0E2] border border-[#FF7A1A]/30 flex items-center justify-between"
                >
                  <div>
                    <p className="text-xs font-bold text-[#8A3400]">{b.reason}</p>
                    <p className="text-[11px] text-[#4A4A56] tabular-nums">
                      {b.startTime} - {b.endTime}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      setError('');
                      try {
                        await onDeleteBlock(b.id);
                      } catch (err: any) {
                        setError(err?.message || 'Não foi possível remover o bloqueio.');
                      }
                    }}
                    className="p-2 rounded-lg text-[#C62828] hover:bg-white transition cursor-pointer"
                    title="Remover bloqueio"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
