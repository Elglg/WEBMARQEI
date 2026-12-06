import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Star,
  Copy,
  Check,
  QrCode,
  Send,
  ShieldCheck,
  Briefcase
} from 'lucide-react';
import { AppConfigPayment, SubscriptionData } from '../types/marqei';
import {
  formatMoney,
  formatPlanName,
  generatePixPayload,
  getRemainingTrialDays,
  isBusinessTrialActive,
  isSubscriptionActive,
  isTrialActive
} from '../utils/marqeiUtils';

interface PixSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: SubscriptionData;
  appConfig: AppConfigPayment;
  userEmail: string;
  initialTier?: 'individual' | 'business';
  onReportPayment: () => Promise<void>;
}

export const PixSubscriptionModal: React.FC<PixSubscriptionModalProps> = ({
  isOpen,
  onClose,
  subscription,
  appConfig,
  userEmail,
  initialTier = 'individual',
  onReportPayment
}) => {
  const [selectedTier, setSelectedTier] = useState<'individual' | 'business'>(initialTier);
  const [selectedBilling, setSelectedBilling] = useState<'mensal' | 'anual'>('mensal');
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [isReporting, setIsReporting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedTier(initialTier);
      setCopiedKey(false);
      setCopiedPayload(false);
    }
  }, [isOpen, initialTier]);

  const currentPrice = useMemo(() => {
    if (selectedTier === 'business') {
      return selectedBilling === 'anual'
        ? appConfig.businessYearlyPrice ?? 397.0
        : appConfig.businessMonthlyPrice ?? 49.9;
    }
    return selectedBilling === 'anual' ? appConfig.yearlyPrice : appConfig.monthlyPrice;
  }, [selectedTier, selectedBilling, appConfig]);

  const planLabel = useMemo(() => {
    if (selectedTier === 'business') {
      return selectedBilling === 'anual' ? 'Plano Business Anual' : 'Plano Business Mensal';
    }
    return selectedBilling === 'anual' ? 'Plano Individual Anual' : 'Plano Individual Mensal';
  }, [selectedTier, selectedBilling]);

  const pixCopiaECola = useMemo(
    () =>
      generatePixPayload(
        appConfig.pixKey,
        appConfig.beneficiaryName,
        appConfig.beneficiaryCity,
        currentPrice,
        'ASSINA'
      ),
    [appConfig, currentPrice]
  );

  if (!isOpen) return null;

  const remainingTrial = getRemainingTrialDays(subscription);
  const activeSub = isSubscriptionActive(subscription);
  const activeTrial = isTrialActive(subscription);
  const businessTrial = isBusinessTrialActive(subscription);
  const cleanWa = (appConfig.supportWhatsApp || '').replace(/\D/g, '');
  const whatsAppProofUrl = cleanWa
    ? `https://api.whatsapp.com/send?phone=${cleanWa}&text=${encodeURIComponent(
        `Olá! Sou assinante do MARQEI (${userEmail}). Acabei de realizar o pagamento Pix do ${planLabel} no valor de ${formatMoney(
          currentPrice
        )}. Segue meu comprovante para liberação/renovação do meu acesso!`
      )}`
    : '';

  const copyText = (text: string, type: 'key' | 'payload') => {
    navigator.clipboard.writeText(text);
    if (type === 'key') {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } else {
      setCopiedPayload(true);
      setTimeout(() => setCopiedPayload(false), 2000);
    }
  };

  const handleReport = async () => {
    setIsReporting(true);
    try {
      await onReportPayment();
    } finally {
      setIsReporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-[#F9F9FB] rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl border border-[#D6D6DC] flex flex-col">
        <div className="sticky top-0 bg-white/95 backdrop-blur-xs z-10 px-6 pt-5 pb-3 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#FFF0E2] text-[#D95500] flex items-center justify-center shrink-0">
              <Star className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F0F12]">Assinatura do App</h2>
              <p className="text-xs text-[#4A4A56]">Acesso completo e ilimitado via Pix</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {/* Status atual */}
          <div
            className={`p-3.5 rounded-2xl border text-xs ${
              activeSub
                ? 'bg-[#E5F7EC] border-[#0F7838]/30 text-[#094820]'
                : businessTrial
                ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E3A8A]'
                : 'bg-[#FFF0E2] border-[#FF7A1A]/30 text-[#8A3400]'
            }`}
          >
            <p className="font-bold">
              Plano atual: {formatPlanName(subscription.planType, subscription.status)} ·{' '}
              {activeSub
                ? 'Ativo'
                : businessTrial
                ? `Teste Business · ${remainingTrial} dia(s) restante(s)`
                : activeTrial
                ? `${remainingTrial} dia(s) de teste`
                : 'Pendente de ativação'}
            </p>
            {subscription.notes && <p className="mt-0.5 opacity-90">{subscription.notes}</p>}
          </div>

          {/* Seletor Individual vs Business */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSelectedTier('individual')}
              className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                selectedTier === 'individual'
                  ? 'bg-white border-[#FF7A1A] ring-2 ring-[#FF7A1A]/20'
                  : 'bg-white border-[#D6D6DC]'
              }`}
            >
              <p className="text-xs font-bold text-[#0F0F12]">Individual</p>
              <p className="text-[11px] text-[#4A4A56] mt-0.5">Agenda, Clientes e Financeiro</p>
            </button>

            <button
              type="button"
              onClick={() => setSelectedTier('business')}
              className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                selectedTier === 'business'
                  ? 'bg-blue-50/70 border-blue-600 ring-2 ring-blue-600/20'
                  : 'bg-white border-[#D6D6DC]'
              }`}
            >
              <p className="text-xs font-bold text-blue-700 inline-flex items-center gap-1">
                <Briefcase className="w-3.5 h-3.5" />
                <span>Business</span>
              </p>
              <p className="text-[11px] text-[#4A4A56] mt-0.5">
                + Link Público & Equipe/Comissões
              </p>
            </button>
          </div>

          {/* Mensal vs Anual */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setSelectedBilling('mensal')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer tabular-nums ${
                selectedBilling === 'mensal'
                  ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                  : 'bg-white text-[#0F0F12] border-[#D6D6DC]'
              }`}
            >
              Mensal ·{' '}
              {formatMoney(
                selectedTier === 'business'
                  ? appConfig.businessMonthlyPrice ?? 49.9
                  : appConfig.monthlyPrice
              )}
            </button>
            <button
              type="button"
              onClick={() => setSelectedBilling('anual')}
              className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer tabular-nums ${
                selectedBilling === 'anual'
                  ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                  : 'bg-white text-[#0F0F12] border-[#D6D6DC]'
              }`}
            >
              Anual ·{' '}
              {formatMoney(
                selectedTier === 'business'
                  ? appConfig.businessYearlyPrice ?? 397.0
                  : appConfig.yearlyPrice
              )}
            </button>
          </div>

          {/* Cartão Pix */}
          <div className="bg-white rounded-2xl p-4 border border-[#D6D6DC] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F0F12]">{planLabel}</span>
              <span className="text-lg font-extrabold text-[#D95500] tabular-nums">
                {formatMoney(currentPrice)}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-[#F6F6F8] border border-[#D6D6DC] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] text-[#4A4A56]">Chave Pix ({appConfig.pixKeyType || 'Pix'}):</p>
                <p className="text-xs font-bold text-[#0F0F12] truncate select-all">
                  {appConfig.pixKey || 'Carregando dados Pix...'}
                </p>
              </div>
              <button
                type="button"
                disabled={!appConfig.pixKey}
                onClick={() => copyText(appConfig.pixKey, 'key')}
                className="p-2 rounded-lg bg-white border border-[#D6D6DC] text-[#FF7A1A] hover:bg-[#FFF0E2] cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                title="Copiar Chave Pix"
              >
                {copiedKey ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>

            <button
              type="button"
              disabled={!pixCopiaECola}
              onClick={() => copyText(pixCopiaECola, 'payload')}
              className="w-full min-h-[44px] rounded-xl border border-[#FF7A1A] text-[#D95500] hover:bg-[#FFF0E2]/50 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {copiedPayload ? <Check className="w-4 h-4" /> : <QrCode className="w-4 h-4" />}
              <span>
                {copiedPayload ? 'Código Pix Copiado!' : 'Copiar Código Pix Copia e Cola'}
              </span>
            </button>
          </div>

          {whatsAppProofUrl && (
            <a
              href={whatsAppProofUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] rounded-2xl bg-[#25D366] hover:bg-[#1ea952] text-white font-bold text-sm flex items-center justify-center gap-2 transition"
            >
              <Send className="w-4 h-4" />
              <span>Enviar Comprovante no WhatsApp</span>
            </a>
          )}

          {subscription.paymentReported ? (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>Aviso de pagamento enviado ao proprietário! Aguardando confirmação.</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={isReporting}
              onClick={handleReport}
              className="w-full min-h-[44px] rounded-xl bg-white hover:bg-gray-50 border border-[#D6D6DC] text-[#0F0F12] font-bold text-xs cursor-pointer disabled:opacity-50"
            >
              {isReporting ? 'Registrando aviso...' : 'Já fiz o Pix, avisar proprietário'}
            </button>
          )}

          <p className="text-[11px] text-[#4A4A56] flex items-center justify-center gap-1.5 text-center">
            <ShieldCheck className="w-4 h-4 text-[#0F7838] shrink-0" />
            <span>Garantia de segurança: Seus dados cadastrados nunca são excluídos.</span>
          </p>
        </div>
      </div>
    </div>
  );
};
