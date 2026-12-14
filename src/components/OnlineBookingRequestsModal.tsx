import React, { useMemo, useState } from 'react';
import {
  X,
  BellRing,
  Settings,
  Calendar,
  Phone,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  MessageCircle,
  Inbox
} from 'lucide-react';
import {
  Appointment,
  BlockedTime,
  Client,
  OnlineBookingRequest
} from '../types/marqei';
import {
  buildApprovalWhatsAppUrl,
  buildRejectionWhatsAppUrl,
  checkAppointmentConflict,
  formatIsoDateShort,
  formatMoney
} from '../utils/marqeiUtils';

interface OnlineBookingRequestsModalProps {
  isOpen: boolean;
  onClose: () => void;
  requests: OnlineBookingRequest[];
  businessName: string;
  onlineBookingEnabled: boolean;
  autoConfirmOnlineBooking?: boolean;
  appointments: Appointment[];
  blockedTimes: BlockedTime[];
  clients: Client[];
  onOpenLinkSettings: () => void;
  onApproveRequest: (requestId: string) => Promise<{ ok: boolean; message: string }>;
  onRejectRequest: (requestId: string, reason?: string) => Promise<void>;
}

export const OnlineBookingRequestsModal: React.FC<OnlineBookingRequestsModalProps> = ({
  isOpen,
  onClose,
  requests,
  businessName,
  onlineBookingEnabled,
  autoConfirmOnlineBooking = false,
  appointments,
  blockedTimes,
  clients,
  onOpenLinkSettings,
  onApproveRequest,
  onRejectRequest
}) => {
  const [selectedTab, setSelectedTab] = useState<'pending' | 'history'>('pending');
  const [rejectTarget, setRejectTarget] = useState<OnlineBookingRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'pendente'),
    [requests]
  );
  const historyRequests = useMemo(
    () => requests.filter((r) => r.status !== 'pendente'),
    [requests]
  );

  if (!isOpen) return null;

  const visibleList = selectedTab === 'pending' ? pendingRequests : historyRequests;

  const handleApprove = async (req: OnlineBookingRequest) => {
    setBusyId(req.id);
    setFeedback(null);
    try {
      const res = await onApproveRequest(req.id);
      setFeedback({ ok: res.ok, text: res.message });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    try {
      await onRejectRequest(rejectTarget.id, rejectReason.trim() || undefined);
      setFeedback({ ok: true, text: 'Solicitação recusada.' });
      setRejectTarget(null);
      setRejectReason('');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl border border-[#D6D6DC] flex flex-col">
        <div className="sticky top-0 bg-white/95 backdrop-blur-xs z-10 px-6 pt-5 pb-3 border-b border-gray-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#0F0F12] truncate">Solicitações Online</h2>
              <p
                className={`text-xs font-medium ${
                  onlineBookingEnabled ? 'text-[#0F7838]' : 'text-[#4A4A56]'
                }`}
              >
                {onlineBookingEnabled
                  ? autoConfirmOnlineBooking
                    ? 'Link ativo · Confirmação automática na agenda'
                    : 'Link público ativo'
                  : 'Link público desativado'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLinkSettings();
              }}
              className="min-h-[40px] min-w-[40px] rounded-full text-[#D95500] hover:bg-[#FFF0E2] flex items-center justify-center cursor-pointer"
              title="Configurar link"
            >
              <Settings className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold ${
                feedback.ok
                  ? 'bg-[#E5F7EC] text-[#094820] border border-[#0F7838]/20'
                  : 'bg-[#FDE8E8] text-[#C62828] border border-[#C62828]/20'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Tabs */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSelectedTab('pending')}
              className={`min-h-[42px] rounded-xl text-xs font-bold border transition cursor-pointer ${
                selectedTab === 'pending'
                  ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                  : 'bg-[#F6F6F8] text-[#0F0F12] border-[#D6D6DC]'
              }`}
            >
              Pendentes ({pendingRequests.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedTab('history')}
              className={`min-h-[42px] rounded-xl text-xs font-bold border transition cursor-pointer ${
                selectedTab === 'history'
                  ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                  : 'bg-[#F6F6F8] text-[#0F0F12] border-[#D6D6DC]'
              }`}
            >
              Histórico ({historyRequests.length})
            </button>
          </div>

          {rejectTarget && (
            <form
              onSubmit={handleConfirmReject}
              className="p-4 rounded-2xl bg-[#FDE8E8]/60 border border-[#C62828]/30 space-y-3"
            >
              <p className="text-xs font-bold text-[#C62828]">
                Recusar pedido de {rejectTarget.clientName} ({formatIsoDateShort(rejectTarget.date)} às{' '}
                {rejectTarget.time})?
              </p>
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value.slice(0, 240))}
                placeholder="Motivo opcional (ex: Horário já ocupado)"
                className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs text-[#0F0F12] focus:outline-none focus:border-[#C62828]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-3 py-1.5 rounded-lg bg-white text-xs font-semibold text-[#4A4A56] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busyId === rejectTarget.id}
                  className="px-3.5 py-1.5 rounded-lg bg-[#C62828] text-white text-xs font-bold cursor-pointer"
                >
                  Confirmar recusa
                </button>
              </div>
            </form>
          )}

          {visibleList.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#F6F6F8] border border-[#D6D6DC] text-center space-y-2">
              <Inbox className="w-8 h-8 text-[#D95500] mx-auto" />
              <p className="text-sm font-bold text-[#0F0F12]">
                {selectedTab === 'pending'
                  ? 'Nenhuma solicitação pendente'
                  : 'Nenhuma solicitação no histórico'}
              </p>
              <p className="text-xs text-[#4A4A56]">
                {selectedTab === 'pending'
                  ? autoConfirmOnlineBooking
                    ? 'A confirmação automática está ativa — novos agendamentos entram direto na agenda. Apenas exceções ou solicitações antigas ficam pendentes aqui.'
                    : 'Quando uma cliente pedir horário pelo seu link, ele aparecerá aqui para você aprovar ou recusar.'
                  : 'As solicitações aprovadas ou recusadas ficam registradas aqui.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleList.map((req) => {
                const isPending = req.status === 'pendente';
                const isApproved = req.status === 'aprovado';
                const isAutoConfirmed =
                  isApproved &&
                  (req.autoConfirmed === true || Boolean(req.appointmentId?.startsWith('auto_')));
                const conflictMsg = isPending
                  ? checkAppointmentConflict(
                      req.date,
                      req.time,
                      req.durationMinutes || 30,
                      appointments,
                      blockedTimes,
                      clients,
                      undefined,
                      req.professionalId
                    )
                  : null;
                const waUrl = isApproved
                  ? buildApprovalWhatsAppUrl(req, businessName)
                  : !isPending
                  ? buildRejectionWhatsAppUrl(req, businessName, req.rejectionReason)
                  : buildApprovalWhatsAppUrl(req, businessName);

                return (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-white border border-[#D6D6DC] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-[#0F0F12] truncate">
                          {req.clientName}
                        </p>
                        <p className="text-xs text-[#4A4A56] inline-flex items-center gap-1 mt-0.5 tabular-nums">
                          <Phone className="w-3 h-3" />
                          <span>{req.clientPhone}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isAutoConfirmed && (
                          <span className="px-2 py-0.5 rounded-md bg-[#E5F7EC] border border-[#0F7838]/25 text-[#0F7838] text-[10px] font-bold uppercase tracking-wide">
                            Confirmado auto
                          </span>
                        )}
                        <span
                          className={`text-[11px] font-bold uppercase ${
                            isApproved
                              ? 'text-[#0F7838]'
                              : !isPending
                              ? 'text-[#C62828]'
                              : 'text-[#D95500]'
                          }`}
                        >
                          {isApproved ? 'Aprovado' : !isPending ? 'Recusado' : 'Pendente'}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#F6F6F8] space-y-1 text-xs">
                      <p className="font-bold text-[#0F0F12]">
                        {req.serviceName} · {formatMoney(req.servicePrice)} ({req.durationMinutes} min)
                      </p>
                      {req.professionalName && (
                        <p className="font-semibold text-[#D95500]">
                          Profissional: {req.professionalName}
                        </p>
                      )}
                      <p className="text-[#26262E] inline-flex items-center gap-1.5 tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-[#FF7A1A]" />
                        <span>
                          {formatIsoDateShort(req.date)} às {req.time}
                        </span>
                      </p>
                      {req.notes && (
                        <p className="text-[#4A4A56] pt-1">Obs: {req.notes}</p>
                      )}
                      {req.rejectionReason && (
                        <p className="text-[#C62828] font-medium pt-1">
                          Motivo: {req.rejectionReason}
                        </p>
                      )}
                    </div>

                    {conflictMsg && (
                      <div className="p-2.5 rounded-xl bg-[#FDE8E8] border border-[#C62828]/30 text-[#C62828] text-[11px] font-semibold flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>Conflito na agenda: {conflictMsg}</span>
                      </div>
                    )}

                    {isPending ? (
                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <button
                          type="button"
                          disabled={busyId === req.id || Boolean(conflictMsg)}
                          onClick={() => handleApprove(req)}
                          className="min-h-[42px] px-2 rounded-xl bg-[#0F7838] hover:bg-[#094820] text-white text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer disabled:opacity-40"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Aprovar</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() => {
                            setRejectReason('');
                            setRejectTarget(req);
                          }}
                          className="min-h-[42px] px-2 rounded-xl bg-white hover:bg-[#FDE8E8] border border-[#C62828] text-[#C62828] text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Recusar</span>
                        </button>
                        {waUrl ? (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[42px] px-2 rounded-xl bg-white hover:bg-[#E5F7EC] border border-[#0F7838] text-[#0F7838] text-xs font-bold flex items-center justify-center gap-1 transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>WhatsApp</span>
                          </a>
                        ) : (
                          <span />
                        )}
                      </div>
                    ) : (
                      waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full min-h-[42px] rounded-xl bg-white hover:bg-[#E5F7EC] border border-[#0F7838] text-[#0F7838] text-xs font-bold flex items-center justify-center gap-1.5 transition"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>Avisar cliente no WhatsApp</span>
                        </a>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
