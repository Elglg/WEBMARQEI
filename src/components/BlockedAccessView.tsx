import React, { useEffect, useMemo, useState } from 'react';
import {
  Lock,
  Copy,
  Check,
  QrCode,
  Send,
  RefreshCw,
  LogOut,
  ShieldCheck,
  Briefcase,
  Users
} from 'lucide-react';
import { AppConfigPayment, StaffWorkspaceLink, SubscriptionData } from '../types/marqei';
import {
  formatMoney,
  generatePixPayload,
  isBusinessPlan,
  isSubscriptionSuspended
} from '../utils/marqeiUtils';

interface BlockedAccessViewProps {
  subscription: SubscriptionData;
  appConfig: AppConfigPayment;
  userEmail: string;
  staffWorkspaces?: StaffWorkspaceLink[];
  onEnterStaffWorkspace?: (link: StaffWorkspaceLink) => void;
  onReportPayment: () => Promise<void>;
  onRefreshAccess: () => Promise<void> | void;
  onLogout: () => Promise<void>;
}

export const BlockedAccessView: React.FC<BlockedAccessViewProps> = ({
  subscription,
  appConfig,
  userEmail,
  staffWorkspaces = [],
  onEnterStaffWorkspace,
  onReportPayment,
  onRefreshAccess,
  onLogout
}) => {
  const [selectedTier, setSelectedTier] = useState<'individual' | 'business'>(
    isBusinessPlan(subscription) ? 'business' : 'individual'
  );
  const [selectedBilling, setSelectedBilling] = useState<'mensal' | 'anual'>('mensal');
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedPayload, setCopiedPayload] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState('');

  useEffect(() => {
    setSelectedTier(isBusinessPlan(subscription) ? 'business' : 'individual');
  }, [subscription.planType]);

  const isSuspended = isSubscriptionSuspended(subscription);
  const wasBusinessTrial =
    subscription.status === 'trial_business' ||
    (subscription.planType || '').trim().toLowerCase() === 'business_trial';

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

  const cleanWa = (appConfig.supportWhatsApp || '').replace(/\D/g, '');
  const whatsAppProofUrl = cleanWa
    ? `https://api.whatsapp.com/send?phone=${cleanWa}&text=${encodeURIComponent(
        `Olá! Meu acesso ao MARQEI está aguardando liberação (${userEmail}). Acabei de realizar o pagamento Pix do ${planLabel} no valor de ${formatMoney(
          currentPrice
        )}. Segue meu comprovante para reativação!`
      )}`
    : '';

  const copyText = (text: string, type: 'key' | 'payload') => {
    if (!text) return;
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
    setFeedbackMsg('');
    try {
      await onReportPayment();
      setFeedbackMsg('Aviso enviado! Aguarde a confirmação do pagamento.');
    } finally {
      setIsReporting(false);
    }
  };

  const handleRefresh = async () => {
    setIsChecking(true);
    setFeedbackMsg('');
    try {
      await onRefreshAccess();
      setFeedbackMsg(
        'Status verificado. Assim que sua assinatura for liberada, o painel abrirá automaticamente.'
      );
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F7FA] flex flex-col items-center justify-center px-4 py-8 selection:bg-[#FF7A1A] selection:text-white">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-[#D6D6DC] shadow-xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col items-center text-center">
          <div
            className={`w-16 h-16 rounded-full flex items-center justify-center mb-3 ${
              isSuspended ? 'bg-[#FDE8E8] text-[#C62828]' : 'bg-amber-100 text-amber-700'
            }`}
          >
            <Lock className="w-8 h-8" />
          </div>
          <h1 className="font-display text-xl font-extrabold text-[#0F0F12]">
            {isSuspended
              ? 'Acesso Temporariamente Suspenso'
              : wasBusinessTrial
              ? 'Período de Teste Encerrado'
              : 'Período de Demonstração Encerrado'}
          </h1>
          <p className="text-xs sm:text-sm text-[#4A4A56] mt-1.5 leading-relaxed max-w-md">
            {isSuspended
              ? 'O acesso ao aplicativo foi pausado até a regularização da assinatura. Seus dados continuam salvos com segurança.'
              : wasBusinessTrial
              ? 'Seu período de teste do Plano Business chegou ao fim. Para continuar usando todos os recursos, ative seu plano via Pix.'
              : 'Seus 7 dias gratuitos de teste chegaram ao fim. Para continuar usando todos os recursos, ative seu plano via Pix.'}
          </p>
        </div>

        {staffWorkspaces.length > 0 && onEnterStaffWorkspace && (
          <div className="p-4 rounded-2xl bg-[#EFF6FF] border-[1.5px] border-[#93C5FD] space-y-2.5">
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-[#1D4ED8] shrink-0" />
              <p className="text-sm font-bold text-[#1E3A8A]">Acesso liberado como Equipe!</p>
            </div>
            <p className="text-xs text-[#0F0F12] leading-relaxed">
              Você está vinculado(a) a um salão no Plano Business. Entre no Modo Equipe gratuitamente:
            </p>
            <div className="space-y-2">
              {staffWorkspaces.map((link) => (
                <button
                  key={link.docId}
                  type="button"
                  onClick={() => onEnterStaffWorkspace(link)}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1e40af] text-white font-bold text-xs transition cursor-pointer"
                >
                  Entrar em {link.businessName || 'Salão'} ({link.professionalName})
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Seletor Individual vs Business */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedTier('individual')}
            className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
              selectedTier === 'individual'
                ? 'bg-white border-[#FF7A1A] ring-2 ring-[#FF7A1A]/20'
                : 'bg-[#F6F6F8] border-[#D6D6DC]'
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
                : 'bg-[#F6F6F8] border-[#D6D6DC]'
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
        <div className="bg-[#F9F9FB] rounded-2xl p-4 border border-[#D6D6DC] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#0F0F12]">{planLabel}</span>
            <span className="text-lg font-extrabold text-[#D95500] tabular-nums">
              {formatMoney(currentPrice)}
            </span>
          </div>

          <div className="p-3 rounded-xl bg-white border border-[#D6D6DC] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] text-[#4A4A56]">Chave Pix ({appConfig.pixKeyType || 'Pix'}):</p>
              <p className="text-xs font-bold text-[#0F0F12] truncate select-all">
                {appConfig.pixKey || 'Carregando chave Pix...'}
              </p>
            </div>
            <button
              type="button"
              disabled={!appConfig.pixKey}
              onClick={() => copyText(appConfig.pixKey, 'key')}
              className="p-2 rounded-lg bg-[#F6F6F8] border border-[#D6D6DC] text-[#FF7A1A] hover:bg-[#FFF0E2] cursor-pointer shrink-0 disabled:opacity-40"
              title="Copiar Chave Pix"
            >
              {copiedKey ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="button"
            disabled={!pixCopiaECola}
            onClick={() => copyText(pixCopiaECola, 'payload')}
            className="w-full min-h-[44px] rounded-xl border border-[#FF7A1A] text-[#D95500] hover:bg-[#FFF0E2]/50 font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-40"
          >
            {copiedPayload ? <Check className="w-4 h-4" /> : <QrCode className="w-4 h-4" />}
            <span>
              {copiedPayload ? 'Código Pix Copiado!' : 'Copiar Código Pix Copia e Cola'}
            </span>
          </button>
        </div>

        <div className="space-y-2.5">
          {whatsAppProofUrl && (
            <a
              href={whatsAppProofUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[46px] rounded-2xl bg-[#25D366] hover:bg-[#1ea952] text-white font-bold text-xs flex items-center justify-center gap-2 transition"
            >
              <Send className="w-4 h-4" />
              <span>Enviar Comprovante no WhatsApp</span>
            </a>
          )}

          {subscription.paymentReported ? (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-semibold flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>Aviso de pagamento registrado! Aguardando confirmação para liberação.</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={isReporting}
              onClick={handleReport}
              className="w-full min-h-[44px] rounded-xl bg-white hover:bg-gray-50 border border-[#D6D6DC] text-[#0F0F12] font-bold text-xs cursor-pointer disabled:opacity-50"
            >
              {isReporting ? 'Registrando aviso...' : 'Já fiz o Pix, avisar liberação'}
            </button>
          )}

          <button
            type="button"
            disabled={isChecking}
            onClick={handleRefresh}
            className="w-full min-h-[44px] rounded-xl bg-[#F6F6F8] hover:bg-gray-200 border border-[#D6D6DC] text-[#0F0F12] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${isChecking ? 'animate-spin' : ''}`} />
            <span>{isChecking ? 'Verificando...' : 'Verificar liberação agora'}</span>
          </button>

          {feedbackMsg && (
            <p className="text-[11px] font-semibold text-[#0F7838] text-center">{feedbackMsg}</p>
          )}
        </div>

        <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
          <span className="text-[#4A4A56] inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#0F7838] shrink-0" />
            <span>Seus dados permanecem salvos</span>
          </span>
          <button
            type="button"
            onClick={onLogout}
            className="text-[#C62828] font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair da conta</span>
          </button>
        </div>
      </div>
    </div>
  );
};
