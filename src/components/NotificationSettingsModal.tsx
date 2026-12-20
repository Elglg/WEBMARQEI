import React, { useState, useEffect } from 'react';
import { X, Bell, Check } from 'lucide-react';
import { BusinessSettings } from '../types/marqei';
import { ErrorPopupToast } from './ErrorPopupToast';

interface NotificationSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: BusinessSettings;
  onSaveSettings: (updates: Partial<BusinessSettings>) => Promise<void>;
}

export const NotificationSettingsModal: React.FC<NotificationSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings
}) => {
  const [enabled, setEnabled] = useState(settings.notificationsEnabled);
  const [minutesBefore, setMinutesBefore] = useState(settings.reminderMinutesBefore);
  const [notifyUpcoming, setNotifyUpcoming] = useState(settings.notifyUpcomingReminder);
  const [notifyCancelled, setNotifyCancelled] = useState(settings.notifyCancelledAppointments);
  const [notifyArrived, setNotifyArrived] = useState(settings.notifyClientArrived);
  const [notifyBirthday, setNotifyBirthday] = useState(settings.notifyClientBirthday);
  const [notifyNewClient, setNotifyNewClient] = useState(settings.notifyNewClient);
  const [notifyOnlineBooking, setNotifyOnlineBooking] = useState(settings.notifyOnlineBookingRequest);
  const [savedMsg, setSavedMsg] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setEnabled(settings.notificationsEnabled);
    setMinutesBefore(settings.reminderMinutesBefore || 30);
    setNotifyUpcoming(settings.notifyUpcomingReminder);
    setNotifyCancelled(settings.notifyCancelledAppointments);
    setNotifyArrived(settings.notifyClientArrived);
    setNotifyBirthday(settings.notifyClientBirthday);
    setNotifyNewClient(settings.notifyNewClient);
    setNotifyOnlineBooking(settings.notifyOnlineBookingRequest);
    setSavedMsg(false);
    setErrorMsg('');
  }, [settings, isOpen]);

  if (!isOpen) return null;

  const handleSave = async () => {
    setIsSaving(true);
    setSavedMsg(false);
    setErrorMsg('');
    try {
      await onSaveSettings({
        notificationsEnabled: enabled,
        reminderMinutesBefore: minutesBefore,
        notifyUpcomingReminder: notifyUpcoming,
        notifyCancelledAppointments: notifyCancelled,
        notifyClientArrived: notifyArrived,
        notifyClientBirthday: notifyBirthday,
        notifyNewClient: notifyNewClient,
        notifyOnlineBookingRequest: notifyOnlineBooking
      });
      setSavedMsg(true);
      setTimeout(() => {
        setSavedMsg(false);
        onClose();
      }, 900);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível salvar as preferências. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  const categories = [
    { label: 'Lembrete de agendamento próximo', value: notifyUpcoming, setter: setNotifyUpcoming },
    { label: 'Cliente aniversariante', value: notifyBirthday, setter: setNotifyBirthday },
    { label: 'Agendamento cancelado', value: notifyCancelled, setter: setNotifyCancelled },
    { label: 'Cliente chegou', value: notifyArrived, setter: setNotifyArrived },
    { label: 'Cliente novo cadastrado', value: notifyNewClient, setter: setNotifyNewClient },
    { label: 'Solicitação de agendamento online', value: notifyOnlineBooking, setter: setNotifyOnlineBooking }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <ErrorPopupToast message={errorMsg} onClose={() => setErrorMsg('')} />
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-md max-h-[90vh] overflow-y-auto shadow-2xl border border-[#D6D6DC] p-5 sm:p-6">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <h3 className="text-lg font-bold text-[#0F0F12] flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#FF7A1A]" />
            <span>Notificações</span>
          </h3>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="p-3.5 rounded-2xl bg-[#F6F6F8] border border-[#D6D6DC]/60 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-[#0F0F12]">Ativar alertas e lembretes</p>
              <p className="text-xs text-[#4A4A56]">Sincronizado com seu aplicativo Android</p>
            </div>
            <button
              type="button"
              onClick={() => setEnabled(!enabled)}
              className={`w-12 h-6 rounded-full transition-colors relative cursor-pointer ${
                enabled ? 'bg-[#FF7A1A]' : 'bg-gray-300'
              }`}
            >
              <span
                className={`w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform ${
                  enabled ? 'left-6.5' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          <div>
            <p className="text-xs font-bold text-[#26262E] mb-2">Antecedência do aviso:</p>
            <div className="flex flex-wrap gap-2">
              {[10, 15, 30, 60, 120].map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setMinutesBefore(min)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    minutesBefore === min
                      ? 'bg-[#FF7A1A] text-white'
                      : 'bg-[#F6F6F8] text-[#26262E] border border-[#D6D6DC]'
                  }`}
                >
                  {min >= 60 ? `${min / 60}h` : `${min} min`}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#D6D6DC] divide-y divide-gray-100">
            {categories.map((cat) => (
              <label
                key={cat.label}
                className="p-3.5 flex items-center justify-between cursor-pointer hover:bg-[#F6F6F8]"
              >
                <span className="text-xs font-semibold text-[#0F0F12]">{cat.label}</span>
                <input
                  type="checkbox"
                  checked={cat.value}
                  onChange={(e) => cat.setter(e.target.checked)}
                  className="w-4 h-4 accent-[#FF7A1A] cursor-pointer"
                />
              </label>
            ))}
          </div>

          {savedMsg && (
            <div className="p-2.5 rounded-xl bg-[#E5F7EC] text-[#094820] text-xs font-semibold flex items-center gap-1.5">
              <Check className="w-4 h-4" />
              <span>Preferências de notificações salvas!</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="w-full min-h-[46px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm transition cursor-pointer disabled:opacity-50"
          >
            {isSaving ? 'Salvando...' : 'Salvar Preferências'}
          </button>
        </div>
      </div>
    </div>
  );
};
