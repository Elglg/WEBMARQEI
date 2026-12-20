import React, { useEffect, useMemo, useState } from 'react';
import { X, DollarSign, ArrowUp, ArrowDown, Tag, User, Calendar, Trash2 } from 'lucide-react';
import { Client, PaymentMethod, Transaction } from '../types/marqei';
import { getTodayIsoDate } from '../utils/marqeiUtils';
import { ErrorPopupToast } from './ErrorPopupToast';

interface NewTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  clients: Client[];
  editingTransaction?: Transaction | null;
  onSave: (transaction: Omit<Transaction, 'id'> & { id?: string }) => Promise<void>;
  onDelete?: (txId: string) => Promise<void>;
}

export const NewTransactionModal: React.FC<NewTransactionModalProps> = ({
  isOpen,
  onClose,
  clients,
  editingTransaction,
  onSave,
  onDelete
}) => {
  const activeClients = useMemo(() => clients.filter((c) => !c.archived), [clients]);

  const [type, setType] = useState<'entrada' | 'saida'>('entrada');
  const [desc, setDesc] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [date, setDate] = useState(getTodayIsoDate());
  const [value, setValue] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<NonNullable<Transaction['paymentMethod']>>('Pix');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setDesc(editingTransaction.desc || editingTransaction.title || '');
      setSelectedClientId(editingTransaction.clientId || '');
      setDate(editingTransaction.date || getTodayIsoDate());
      setValue((editingTransaction.value || 0).toFixed(2).replace('.', ','));
      setPaymentMethod((editingTransaction.paymentMethod as NonNullable<Transaction['paymentMethod']>) || 'Pix');
    } else {
      setType('entrada');
      setDesc('');
      setSelectedClientId('');
      setDate(getTodayIsoDate());
      setValue('');
      setPaymentMethod('Pix');
    }
    setErrorMsg('');
  }, [isOpen, editingTransaction]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numVal = parseFloat(value.replace(/\./g, '').replace(',', '.'));
    if (!desc.trim() || !Number.isFinite(numVal) || numVal <= 0) return;

    const linkedClient = clients.find((c) => c.id === selectedClientId);
    setIsSaving(true);
    setErrorMsg('');
    try {
      await onSave({
        id: editingTransaction?.id,
        type,
        desc: desc.trim(),
        value: numVal,
        date: date || getTodayIsoDate(),
        clientId: selectedClientId || null,
        paymentMethod,
        appointmentId: editingTransaction?.appointmentId || null,
        auto: editingTransaction?.auto || false,
        createdAt: editingTransaction?.createdAt || Date.now(),
        clientNameSnapshot: linkedClient?.name || editingTransaction?.clientNameSnapshot || ''
      });
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível salvar o lançamento. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingTransaction || !onDelete) return;
    setIsSaving(true);
    setErrorMsg('');
    try {
      await onDelete(editingTransaction.id);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível excluir o lançamento. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <ErrorPopupToast message={errorMsg} onClose={() => setErrorMsg('')} />
      <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl border border-[#D6D6DC]">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <h3 className="text-base font-bold text-[#0F0F12] flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-[#FF7A1A]" />
            <span>{editingTransaction ? 'Editar Lançamento' : 'Lançar Entrada ou Saída'}</span>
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
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setType('entrada')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                type === 'entrada'
                  ? 'bg-[#0F7838] text-white'
                  : 'bg-[#F6F6F8] text-[#4A4A56] hover:bg-gray-200'
              }`}
            >
              <ArrowUp className="w-4 h-4" />
              <span>Entrada</span>
            </button>

            <button
              type="button"
              onClick={() => setType('saida')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                type === 'saida'
                  ? 'bg-[#C62828] text-white'
                  : 'bg-[#F6F6F8] text-[#4A4A56] hover:bg-gray-200'
              }`}
            >
              <ArrowDown className="w-4 h-4" />
              <span>Saída</span>
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#4A4A56]" />
              <span>Descrição</span>
            </label>
            <input
              type="text"
              required
              placeholder={
                type === 'entrada'
                  ? 'Ex: Atendimento avulso, Venda de produto...'
                  : 'Ex: Compra de materiais, Luz, Aluguel...'
              }
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-[#FF7A1A]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#26262E] mb-1">Valor (R$)</label>
              <input
                type="text"
                required
                placeholder="0,00"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className={`w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2.5 text-sm font-bold tabular-nums focus:outline-none focus:border-[#FF7A1A] ${
                  type === 'entrada' ? 'text-[#0F7838]' : 'text-[#C62828]'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#26262E] mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#4A4A56]" />
                <span>Data</span>
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#FF7A1A]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#4A4A56]" />
              <span>Cliente (opcional)</span>
            </label>
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:border-[#FF7A1A]"
            >
              <option value="">Sem cliente vinculado</option>
              {activeClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#26262E] mb-1.5">Forma de Pagamento</label>
            <div className="grid grid-cols-4 gap-2">
              {(['Pix', 'Dinheiro', 'Cartão', 'Boleto'] as PaymentMethod[]).map((method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPaymentMethod(method)}
                  className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    paymentMethod === method
                      ? 'bg-[#FF7A1A] text-white'
                      : 'bg-[#F6F6F8] text-[#26262E] hover:bg-gray-200'
                  }`}
                >
                  {method}
                </button>
              ))}
            </div>
            {editingTransaction?.paymentMethod === 'Online / Retirada' && (
              <button
                type="button"
                onClick={() => setPaymentMethod('Online / Retirada')}
                className={`mt-2 w-full py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  paymentMethod === 'Online / Retirada'
                    ? 'bg-[#0F7838] text-white'
                    : 'bg-[#F6F6F8] text-[#26262E] hover:bg-gray-200'
                }`}
              >
                Online / Retirada
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-gray-100">
            {editingTransaction && onDelete ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={isSaving}
                className="px-3 py-2 rounded-xl bg-[#FDE8E8] text-[#C62828] text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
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
                className={`px-5 py-2.5 text-xs font-bold text-white rounded-xl cursor-pointer disabled:opacity-50 ${
                  type === 'entrada' ? 'bg-[#0F7838] hover:bg-[#094820]' : 'bg-[#C62828] hover:bg-red-800'
                }`}
              >
                {isSaving ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
