import React, { useEffect, useState } from 'react';
import { X, User, Phone, Gift, FileText } from 'lucide-react';
import { Client, ClientType } from '../types/marqei';
import { getTodayIsoDate } from '../utils/marqeiUtils';
import { ErrorPopupToast } from './ErrorPopupToast';

interface ClientModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingClient?: Client | null;
  prefillContact?: { name: string; phone: string } | null;
  onSave: (clientData: {
    id?: string;
    name: string;
    phone: string;
    birthday?: string;
    type: ClientType;
    notes?: string;
    customSince?: string;
    customLastVisit?: string;
  }) => Promise<void>;
}

export const ClientModal: React.FC<ClientModalProps> = ({
  isOpen,
  onClose,
  editingClient,
  prefillContact,
  onSave
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+55 31 ');
  const [birthday, setBirthday] = useState('');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingClient) {
      setName(editingClient.name || '');
      setPhone(editingClient.phone || '');
      setBirthday(editingClient.birthday || '');
      setNotes(editingClient.notes || '');
    } else if (prefillContact) {
      setName(prefillContact.name || '');
      setPhone(prefillContact.phone || '');
      setBirthday('');
      setNotes('');
    } else {
      setName('');
      setPhone('+55 31 ');
      setBirthday('');
      setNotes('');
    }
    setErrorMsg('');
  }, [isOpen, editingClient, prefillContact]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    setErrorMsg('');
    try {
      await onSave({
        id: editingClient?.id,
        name: name.trim(),
        phone: phone.trim(),
        birthday: birthday.trim() || undefined,
        type: editingClient?.type || 'novo',
        notes: notes.trim() || undefined,
        customSince: editingClient?.customSince || getTodayIsoDate(),
        customLastVisit: editingClient?.customLastVisit
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível salvar o cliente. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <ErrorPopupToast message={errorMsg} onClose={() => setErrorMsg('')} />
      <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-[#D6D6DC]">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h3 className="text-base font-bold text-[#0F0F12] flex items-center gap-2">
            <User className="w-5 h-5 text-[#FF7A1A]" />
            <span>{editingClient ? 'Editar Cliente' : 'Cadastrar Cliente'}</span>
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#4A4A56]" />
              <span>Nome Completo</span>
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Amanda Silva"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#FF7A1A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-[#4A4A56]" />
              <span>Telefone / WhatsApp</span>
            </label>
            <input
              type="tel"
              placeholder="+55 31 98765-4321"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2.5 text-sm tabular-nums focus:outline-none focus:border-[#FF7A1A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1 flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5 text-[#FF7A1A]" />
              <span>Aniversário (opcional: DD/MM ou AAAA-MM-DD)</span>
            </label>
            <input
              type="text"
              placeholder="Ex: 24/09 ou 1995-09-24"
              value={birthday}
              onChange={(e) => setBirthday(e.target.value)}
              className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#FF7A1A]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#4A4A56]" />
              <span>Observações</span>
            </label>
            <textarea
              rows={2}
              placeholder="Ex: Prefere tons claros"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-[#FF7A1A] resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#4A4A56] hover:bg-gray-100 rounded-xl cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2.5 text-xs font-bold text-white bg-[#FF7A1A] hover:bg-[#D95500] rounded-xl cursor-pointer disabled:opacity-50"
            >
              {isSaving ? 'Salvando...' : 'Salvar Cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
