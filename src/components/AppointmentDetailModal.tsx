import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  RefreshCw,
  User as UserIcon,
  Pencil,
  Package,
  CreditCard,
  Send,
  Check,
  RotateCcw,
  ShoppingBag
} from 'lucide-react';
import { Appointment, Client, PaymentMethod, Product, Professional } from '../types/marqei';
import { StaffAvatar } from './StaffAvatar';
import {
  calculateClientProfileStats,
  calculateCommissionAmount,
  decodeAppointmentProducts,
  effectiveCommissionPercent,
  formatClientMetaDate,
  formatDateDisplay,
  formatMoney,
  getAppointmentServicesOnlyValue,
  isFinalizedAppointment,
  normalizePhoneForWhatsApp,
  resolveAppointmentProductsTotal,
  resolveAppointmentServices,
  resolveClientName,
  resolveClientSinceDate
} from '../utils/marqeiUtils';

interface AppointmentDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointment: Appointment | null;
  allAppointments: Appointment[];
  client?: Client;
  staffName?: string;
  products: Product[];
  professionals?: Professional[];
  hasBusinessAccess?: boolean;
  onEditAppointment: (appointment: Appointment) => void;
  onFinalizeOnly: (appointmentId: string) => Promise<void>;
  onReopenAppointment: (appointmentId: string) => Promise<void>;
  onCancelAppointment: (appointmentId: string) => Promise<void>;
  onCloseAccount: (appointmentId: string, paymentMethod: PaymentMethod) => Promise<void>;
  onRegisterPartialPayment: (
    appointmentId: string,
    amount: number,
    paymentMethod: PaymentMethod
  ) => Promise<void>;
  onRegisterProductUse: (productId: string, quantity: number) => Promise<void>;
  onViewClient?: (client: Client) => void;
}

export const AppointmentDetailModal: React.FC<AppointmentDetailModalProps> = ({
  isOpen,
  onClose,
  appointment,
  allAppointments,
  client,
  staffName = 'Meu Negócio',
  products,
  professionals = [],
  hasBusinessAccess = false,
  onEditAppointment,
  onFinalizeOnly,
  onReopenAppointment,
  onCancelAppointment,
  onCloseAccount,
  onRegisterPartialPayment,
  onRegisterProductUse,
  onViewClient
}) => {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Pix');
  const [showPartialBox, setShowPartialBox] = useState(false);
  const [partialAmount, setPartialAmount] = useState('');
  const [showStockBox, setShowStockBox] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [productQty, setProductQty] = useState('1');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (appointment) {
      setPaymentMethod(appointment.paymentMethod || 'Pix');
      setShowPartialBox(false);
      setPartialAmount('');
      setShowStockBox(false);
      setSelectedProductId(products[0]?.id || '');
      setProductQty('1');
      setConfirmCancelId(null);
      setFeedback(null);
    }
  }, [appointment, products]);

  const sameDayAppointments = useMemo(() => {
    if (!appointment) return [];
    const seen = new Set<string>();
    return allAppointments
      .filter((a) => {
        if (seen.has(a.id)) return false;
        seen.add(a.id);
        return a.clientId === appointment.clientId && a.date === appointment.date && a.status !== 'cancelado';
      })
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  }, [allAppointments, appointment]);

  const clientStats = useMemo(() => {
    if (!appointment?.clientId) return { lastVisitIsoDate: null };
    return calculateClientProfileStats(appointment.clientId, allAppointments);
  }, [appointment, allAppointments]);

  if (!isOpen || !appointment) return null;

  const clientName = resolveClientName(client, appointment.clientNameSnapshot, appointment.clientName);
  const clientPhone = client?.phone || appointment.clientPhone || '';
  const cleanPhone = normalizePhoneForWhatsApp(clientPhone);

  const directWhatsAppLink = cleanPhone ? `https://wa.me/${cleanPhone}` : '';
  const reminderWhatsAppLink = cleanPhone
    ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(
        `Olá ${clientName}! Passando para confirmar seu horário agendado de ${appointment.service} dia ${formatDateDisplay(
          appointment.date
        )} às ${appointment.time}.`
      )}`
    : '';

  const sinceDate = resolveClientSinceDate(client);
  const lastVisit = clientStats.lastVisitIsoDate || client?.customLastVisit || null;

  const totalDay = sameDayAppointments.reduce((s, a) => s + (a.value || 0), 0);
  const paidDay = sameDayAppointments.reduce((s, a) => s + (a.paidValue || 0), 0);
  const dueDay = Math.max(0, totalDay - paidDay);

  const handleCheckout = async () => {
    if (dueDay <= 0.009) {
      setFeedback({ type: 'ok', text: 'Esta conta já está totalmente paga.' });
      return;
    }
    setIsSubmitting(true);
    try {
      await onCloseAccount(appointment.id, paymentMethod);
      setFeedback({ type: 'ok', text: `Conta fechada via ${paymentMethod} e lançada no financeiro!` });
      setTimeout(() => onClose(), 1000);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePartialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(partialAmount.replace(',', '.'));
    const apptDue = Math.max(0, (appointment.value || 0) - (appointment.paidValue || 0));
    if (!Number.isFinite(num) || num <= 0 || num > apptDue + 0.01) {
      setFeedback({ type: 'err', text: 'Informe um valor parcial válido até o total pendente.' });
      return;
    }
    setIsSubmitting(true);
    try {
      await onRegisterPartialPayment(appointment.id, num, paymentMethod);
      setShowPartialBox(false);
      setPartialAmount('');
      setFeedback({ type: 'ok', text: `Pagamento parcial de ${formatMoney(num)} registrado!` });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStockUseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const qtyNum = parseInt(productQty, 10) || 0;
    const prod = products.find((p) => p.id === selectedProductId);
    if (!prod || qtyNum <= 0 || qtyNum > prod.qty) {
      setFeedback({ type: 'err', text: 'Quantidade indisponível no estoque.' });
      return;
    }
    setIsSubmitting(true);
    try {
      await onRegisterProductUse(prod.id, qtyNum);
      setShowStockBox(false);
      setFeedback({ type: 'ok', text: `${qtyNum} unidade(s) de ${prod.name} baixada(s) do estoque!` });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg p-5 sm:p-6 shadow-2xl border border-[#D6D6DC] max-h-[92vh] overflow-y-auto">
        <div className="w-10 h-1.5 bg-gray-300 rounded-full mx-auto mb-3 sm:hidden" />

        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <h2 className="text-base font-bold text-[#0F0F12]">Visualizar agendamento</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {feedback && (
          <div
            className={`mt-3 p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
              feedback.type === 'ok'
                ? 'bg-[#E5F7EC] text-[#094820] border border-[#0F7838]/20'
                : 'bg-[#FDE8E8] text-[#C62828] border border-[#C62828]/20'
            }`}
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Cliente e Contatos */}
        <div className="mt-4">
          <h3 className="text-xl font-bold text-[#0F0F12]">{clientName}</h3>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {directWhatsAppLink && (
              <a
                href={directWhatsAppLink}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-[#0F7838] hover:bg-[#094820] text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
              >
                <Send className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            )}
            {clientPhone && (
              <span className="px-3 py-1.5 rounded-xl bg-[#F6F6F8] text-[#26262E] text-xs font-semibold tabular-nums">
                {clientPhone}
              </span>
            )}
          </div>
        </div>

        {/* Histórico resumido do cliente */}
        <div className="mt-4 bg-[#F6F6F8] rounded-2xl p-3.5 border border-[#D6D6DC]/60 grid grid-cols-2 divide-x divide-[#D6D6DC]">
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

        {/* Lembrete WhatsApp */}
        {reminderWhatsAppLink && (
          <div className="mt-3">
            <a
              href={reminderWhatsAppLink}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 rounded-xl border-2 border-[#0F7838] text-[#0F7838] hover:bg-[#E5F7EC] text-xs font-bold flex items-center justify-center gap-2 transition"
            >
              <span>Enviar lembrete pelo WhatsApp</span>
            </a>
          </div>
        )}

        {/* Reagendar / Ver Cliente */}
        <div className="grid grid-cols-2 gap-2.5 mt-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onEditAppointment(appointment);
            }}
            className="min-h-[42px] py-2 px-3 rounded-xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#4A4A56]" />
            <span>Reagendar / Editar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (client && onViewClient) {
                onClose();
                onViewClient(client);
              }
            }}
            disabled={!client || !onViewClient}
            className="min-h-[42px] py-2 px-3 rounded-xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-40"
          >
            <UserIcon className="w-3.5 h-3.5 text-[#FF7A1A]" />
            <span>Ver cliente</span>
          </button>
        </div>

        {/* Agendamentos no dia (suporta múltiplos agendamentos do mesmo cliente no dia) */}
        <div className="mt-5 space-y-2.5">
          <div>
            <p className="text-xs text-[#4A4A56] font-medium">Agendamentos no dia</p>
            <p className="text-sm font-bold text-[#0F0F12]">{formatDateDisplay(appointment.date)}</p>
          </div>

          {sameDayAppointments.map((apptItem) => {
            const finalized = isFinalizedAppointment(apptItem);
            const paidFull = apptItem.paymentStatus === 'pago';
            const serviceBreakdown = resolveAppointmentServices(apptItem);
            const attachedProducts = decodeAppointmentProducts(apptItem.productsJson);
            const itemProductsTotal = resolveAppointmentProductsTotal(apptItem);
            const itemServicesOnly = getAppointmentServicesOnlyValue(apptItem);
            const itemDue = Math.max(0, (apptItem.value || 0) - (apptItem.paidValue || 0));

            return (
              <div key={apptItem.id} className="rounded-2xl border border-[#D6D6DC] overflow-hidden">
                <div
                  className={`px-4 py-2 text-white text-xs font-bold flex items-center justify-between ${
                    finalized || paidFull ? 'bg-[#0F7838]' : 'bg-[#FF7A1A]'
                  }`}
                >
                  <span className="capitalize">
                    {paidFull ? 'Pago · Concluído' : finalized ? 'Finalizado' : apptItem.status || 'Agendado'}
                  </span>
                  <span className="tabular-nums">{apptItem.time}</span>
                </div>

                <div className="p-4 bg-white space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#4A4A56] tabular-nums">
                      {apptItem.time} ({apptItem.duration || 30} min)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEditAppointment(apptItem);
                      }}
                      className="p-1 text-[#4A4A56] hover:text-[#FF7A1A] cursor-pointer"
                      title="Editar agendamento"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>

                  <h4 className="text-base font-bold text-[#0F0F12]">{apptItem.service}</h4>
                  <p className="text-xs text-[#4A4A56]">{staffName}</p>
                  {hasBusinessAccess &&
                    (apptItem.professionalId || apptItem.professionalNameSnapshot) && (() => {
                      const prof = apptItem.professionalId
                        ? professionals.find((p) => p.id === apptItem.professionalId)
                        : undefined;
                      const profName =
                        prof?.name || apptItem.professionalNameSnapshot || 'Profissional';
                      const pct = effectiveCommissionPercent(apptItem, prof);
                      const commVal = calculateCommissionAmount(apptItem, prof);
                      return (
                        <div className="flex items-center flex-wrap gap-2 text-xs pt-0.5">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F0F12]">
                            <StaffAvatar
                              name={profName}
                              photoBase64={prof?.photoBase64}
                              colorHex={prof?.colorHex || '#64748B'}
                              size="sm"
                            />
                            <span>{profName}</span>
                          </span>
                          {(pct > 0 || itemServicesOnly > 0) && (
                            <span className="text-[#D95500] font-semibold tabular-nums">
                              Comissão {pct.toFixed(0)}% ({formatMoney(commVal)})
                            </span>
                          )}
                        </div>
                      );
                    })()}

                  {serviceBreakdown.length > 1 && (
                    <div className="bg-[#F6F6F8] rounded-xl p-2.5 space-y-1">
                      {serviceBreakdown.map((srv, i) => (
                        <div key={i} className="flex items-center justify-between text-[11px] text-[#26262E]">
                          <span>
                            {srv.name} ({srv.durationMinutes} min)
                          </span>
                          <span className="font-semibold tabular-nums">{formatMoney(srv.price)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {attachedProducts.length > 0 && (
                    <div className="bg-[#E5F7EC]/60 border border-[#0F7838]/20 rounded-xl p-2.5 space-y-1">
                      <p className="text-[11px] font-bold text-[#094820] inline-flex items-center gap-1">
                        <ShoppingBag className="w-3 h-3" />
                        <span>Produtos vinculados</span>
                      </p>
                      {attachedProducts.map((prod, idx) => (
                        <div
                          key={`${prod.productId || prod.name}-${idx}`}
                          className="flex items-center justify-between text-[11px] text-[#0F0F12]"
                        >
                          <span>
                            {prod.qty}× {prod.name}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {formatMoney((prod.unitPrice || 0) * Math.max(1, prod.qty || 1))}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <p className="text-sm font-bold text-[#0F0F12] tabular-nums">
                        {formatMoney(apptItem.value)}
                      </p>
                      {itemProductsTotal > 0 && (
                        <p className="text-[11px] text-[#4A4A56] tabular-nums">
                          Serviços: {formatMoney(itemServicesOnly)} · Produtos:{' '}
                          {formatMoney(itemProductsTotal)}
                        </p>
                      )}
                    </div>
                    {apptItem.paidValue > 0 && itemDue > 0.009 && (
                      <p className="text-xs font-semibold text-[#D95500] tabular-nums">
                        Pago: {formatMoney(apptItem.paidValue)} · Falta: {formatMoney(itemDue)}
                      </p>
                    )}
                  </div>

                  {confirmCancelId === apptItem.id ? (
                    <div className="p-3 rounded-xl bg-[#FDE8E8] flex items-center justify-between gap-2 mt-2">
                      <span className="text-xs font-semibold text-[#C62828]">Cancelar este horário?</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(null)}
                          className="px-2.5 py-1 text-xs font-semibold text-[#4A4A56] bg-white rounded-lg cursor-pointer"
                        >
                          Não
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setIsSubmitting(true);
                            try {
                              await onCancelAppointment(apptItem.id);
                              onClose();
                            } finally {
                              setIsSubmitting(false);
                            }
                          }}
                          className="px-3 py-1 text-xs font-bold text-white bg-[#C62828] rounded-lg cursor-pointer"
                        >
                          Confirmar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-end gap-4 pt-2 border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(apptItem.id)}
                        disabled={isSubmitting}
                        className="text-xs text-[#C62828] hover:underline font-semibold cursor-pointer"
                      >
                        Cancelar
                      </button>
                      {finalized ? (
                        <button
                          type="button"
                          onClick={() => onReopenAppointment(apptItem.id)}
                          disabled={isSubmitting}
                          className="text-xs text-[#26262E] hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reabrir</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onFinalizeOnly(apptItem.id)}
                          disabled={isSubmitting}
                          className="text-xs text-[#D95500] hover:underline font-semibold cursor-pointer"
                        >
                          Finalizar
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Registrar Produto do Estoque */}
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowStockBox((s) => !s)}
            className="w-full py-3 rounded-xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Package className="w-4 h-4 text-[#FF7A1A]" />
            <span>Registrar produto usado do estoque</span>
          </button>

          {showStockBox && (
            <form onSubmit={handleStockUseSubmit} className="mt-2 p-3.5 rounded-2xl bg-[#F6F6F8] border border-[#D6D6DC] space-y-2.5">
              {products.length === 0 ? (
                <p className="text-xs text-[#4A4A56]">Nenhum produto cadastrado no estoque ainda.</p>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2">
                    <select
                      value={selectedProductId}
                      onChange={(e) => setSelectedProductId(e.target.value)}
                      className="col-span-2 bg-white border border-[#D6D6DC] rounded-xl px-2.5 py-2 text-xs font-semibold text-[#0F0F12]"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.qty} un)
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min="1"
                      value={productQty}
                      onChange={(e) => setProductQty(e.target.value)}
                      className="bg-white border border-[#D6D6DC] rounded-xl px-2.5 py-2 text-xs font-bold text-[#0F0F12] tabular-nums"
                      placeholder="Qtd"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowStockBox(false)}
                      className="px-3 py-1.5 text-xs font-semibold text-[#4A4A56] cursor-pointer"
                    >
                      Fechar
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-4 py-1.5 rounded-xl bg-[#FF7A1A] text-white text-xs font-bold cursor-pointer"
                    >
                      Baixar
                    </button>
                  </div>
                </>
              )}
            </form>
          )}
        </div>

        {/* Totais e Checkout */}
        <div className="mt-5 pt-4 border-t border-gray-100 space-y-2">
          <div className="flex items-center justify-between text-xs text-[#26262E]">
            <span>
              {sameDayAppointments.some((a) => resolveAppointmentProductsTotal(a) > 0)
                ? 'Total do atendimento (serviços + produtos)'
                : 'Total dos serviços'}
            </span>
            <span className="font-bold tabular-nums">{formatMoney(totalDay)}</span>
          </div>

          <div className="flex items-center justify-between text-xs text-[#26262E]">
            <span>Já recebido</span>
            <span className="font-bold text-[#0F7838] tabular-nums">{formatMoney(paidDay)}</span>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-sm font-bold text-[#0F0F12]">Total a pagar</span>
            <span className="text-2xl font-black text-[#D95500] tabular-nums">{formatMoney(dueDay)}</span>
          </div>
        </div>

        {/* Forma de Pagamento */}
        <div className="mt-4">
          <p className="text-xs font-semibold text-[#26262E] mb-2">Forma de pagamento:</p>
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
        </div>

        {/* Botões de Pagamento */}
        <div className="mt-4 space-y-2">
          <button
            type="button"
            onClick={handleCheckout}
            disabled={isSubmitting || dueDay <= 0.009}
            className="w-full min-h-[48px] py-3.5 rounded-2xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm transition cursor-pointer disabled:opacity-50"
          >
            {isSubmitting
              ? 'Processando...'
              : dueDay <= 0.009
              ? 'Conta Fechada (Pago)'
              : `Fechar conta · ${formatMoney(dueDay)}`}
          </button>

          <button
            type="button"
            onClick={() => setShowPartialBox((p) => !p)}
            disabled={dueDay <= 0.009}
            className="w-full min-h-[44px] py-2.5 rounded-2xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-40"
          >
            <CreditCard className="w-4 h-4 text-[#FF7A1A]" />
            <span>Registrar pagamento parcial</span>
          </button>

          {showPartialBox && (
            <form onSubmit={handlePartialSubmit} className="p-3.5 rounded-2xl bg-[#FFF0E2]/60 border border-[#FF7A1A]/30 space-y-2.5">
              <label className="block text-xs font-bold text-[#0F0F12]">
                Valor recebido agora (R$)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  placeholder="Ex: 20,00"
                  value={partialAmount}
                  onChange={(e) => setPartialAmount(e.target.value)}
                  className="flex-1 bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-sm font-bold text-[#0F0F12] tabular-nums"
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#0F7838] text-white text-xs font-bold cursor-pointer"
                >
                  Confirmar
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
