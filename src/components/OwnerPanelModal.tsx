import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  CreditCard,
  Copy,
  Check,
  MessageCircle,
  Lock,
  Store,
  Users,
  Search,
  Settings,
  ShieldCheck
} from 'lucide-react';
import { BusinessSettings, SubscriptionData, AppConfigPayment, UserRole } from '../types/marqei';
import {
  formatMoney,
  formatPlanName,
  getRemainingTrialDays,
  isBusinessPlan,
  isSubscriptionExpired,
  isSubscriptionSuspended
} from '../utils/marqeiUtils';
import { KAROL_PROTECTED_UID } from '../services/marqeiService';

interface OwnerPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRole: UserRole;
  isAdmin?: boolean;
  settings: BusinessSettings;
  subscription: SubscriptionData;
  appConfig: AppConfigPayment;
  allSubscriptions?: SubscriptionData[];
  onUpdateSettings: (newSettings: Partial<BusinessSettings>) => Promise<void>;
  onReportPayment: () => Promise<void>;
  onAdminUpdateSubscription?: (
    targetUserId: string,
    updates: {
      status: SubscriptionData['status'];
      validUntil: number;
      trialEndDate?: number;
      planType: string;
      notes: string;
    }
  ) => Promise<void>;
  onUpdateAppConfig?: (config: AppConfigPayment) => Promise<void>;
  onToggleRole: () => void;
}

export const OwnerPanelModal: React.FC<OwnerPanelModalProps> = ({
  isOpen,
  onClose,
  currentRole,
  isAdmin = false,
  settings,
  subscription,
  appConfig,
  allSubscriptions = [],
  onUpdateSettings,
  onReportPayment,
  onAdminUpdateSubscription,
  onUpdateAppConfig,
  onToggleRole
}) => {
  const [activeSection, setActiveSection] = useState<'subscribers' | 'pixConfig' | 'business'>(
    isAdmin ? 'subscribers' : 'business'
  );

  const [copied, setCopied] = useState(false);
  const [businessName, setBusinessName] = useState(settings.businessName);
  const [businessSubtitle, setBusinessSubtitle] = useState(settings.businessSubtitle);
  const [reminderMinutes, setReminderMinutes] = useState(String(settings.reminderMinutesBefore || 30));
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [reportedMsg, setReportedMsg] = useState(false);

  // Admin subscribers state
  const [subSearch, setSubSearch] = useState('');
  const [subFilter, setSubFilter] = useState<'all' | 'pending' | 'trial' | 'active' | 'suspended'>('all');
  const [busySubId, setBusySubId] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState('');

  // Admin Pix config form state
  const [cfgPixKey, setCfgPixKey] = useState(appConfig.pixKey);
  const [cfgPixKeyType, setCfgPixKeyType] = useState(appConfig.pixKeyType);
  const [cfgBeneficiaryName, setCfgBeneficiaryName] = useState(appConfig.beneficiaryName);
  const [cfgBeneficiaryCity, setCfgBeneficiaryCity] = useState(appConfig.beneficiaryCity);
  const [cfgSupportWa, setCfgSupportWa] = useState(appConfig.supportWhatsApp);
  const [cfgMonthly, setCfgMonthly] = useState(String(appConfig.monthlyPrice));
  const [cfgYearly, setCfgYearly] = useState(String(appConfig.yearlyPrice));
  const [cfgBusinessMonthly, setCfgBusinessMonthly] = useState(
    String(appConfig.businessMonthlyPrice ?? 49.9)
  );
  const [cfgBusinessYearly, setCfgBusinessYearly] = useState(
    String(appConfig.businessYearlyPrice ?? 397.0)
  );
  const [cfgTrialDays, setCfgTrialDays] = useState(String(appConfig.trialDays || 7));
  const [cfgInstructions, setCfgInstructions] = useState(appConfig.instructions);
  const [cfgSaving, setCfgSaving] = useState(false);

  useEffect(() => {
    setBusinessName(settings.businessName);
    setBusinessSubtitle(settings.businessSubtitle);
    setReminderMinutes(String(settings.reminderMinutesBefore || 30));
  }, [settings, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    setActiveSection(isAdmin ? 'subscribers' : 'business');
    setAdminFeedback('');
    setCfgPixKey(appConfig.pixKey);
    setCfgPixKeyType(appConfig.pixKeyType);
    setCfgBeneficiaryName(appConfig.beneficiaryName);
    setCfgBeneficiaryCity(appConfig.beneficiaryCity);
    setCfgSupportWa(appConfig.supportWhatsApp);
    setCfgMonthly(String(appConfig.monthlyPrice));
    setCfgYearly(String(appConfig.yearlyPrice));
    setCfgBusinessMonthly(String(appConfig.businessMonthlyPrice ?? 49.9));
    setCfgBusinessYearly(String(appConfig.businessYearlyPrice ?? 397.0));
    setCfgTrialDays(String(appConfig.trialDays || 7));
    setCfgInstructions(appConfig.instructions);
  }, [isOpen, isAdmin, appConfig]);

  const filteredSubs = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return allSubscriptions.filter((sub) => {
      if (sub.userId === KAROL_PROTECTED_UID) return false;
      if (subFilter === 'pending' && !sub.paymentReported && sub.status !== 'pending') return false;
      if (subFilter === 'trial' && (sub.status !== 'trial' || isSubscriptionExpired(sub))) return false;
      if (subFilter === 'active' && (sub.status !== 'active' || isSubscriptionExpired(sub))) return false;
      if (
        subFilter === 'suspended' &&
        !isSubscriptionSuspended(sub) &&
        !isSubscriptionExpired(sub)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        (sub.userName || '').toLowerCase().includes(q) ||
        (sub.userEmail || '').toLowerCase().includes(q) ||
        (sub.userId || '').toLowerCase().includes(q)
      );
    });
  }, [allSubscriptions, subSearch, subFilter]);

  // REGRA DE SEGURANÇA: Somente a conta Admin (becca2julia@gmail.com) acessa o Painel do Dono
  if (!isOpen || !isAdmin || currentRole !== 'dono') return null;

  const handleCopyPix = () => {
    navigator.clipboard.writeText(appConfig.pixKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateSettings({
      businessName: businessName.trim() || 'Meu Negócio',
      businessSubtitle: businessSubtitle.trim() || 'Você está no seu painel de clientes',
      reminderMinutesBefore: parseInt(reminderMinutes, 10) || 30
    });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleReportPix = async () => {
    await onReportPayment();
    setReportedMsg(true);
    setTimeout(() => setReportedMsg(false), 3000);
  };

  const handleGrantPlan = async (
    sub: SubscriptionData,
    planType: string,
    days: number | null,
    status: SubscriptionData['status'] = 'active',
    notes?: string
  ) => {
    if (!onAdminUpdateSubscription || sub.userId === KAROL_PROTECTED_UID) return;
    setBusySubId(sub.userId);
    setAdminFeedback('');
    try {
      const now = Date.now();
      if (status === 'trial' || planType === 'trial') {
        const trialBase = Math.max(now, sub.trialEndDate || 0);
        const trialEndDate = trialBase + (days || 7) * 86400000;
        await onAdminUpdateSubscription(sub.userId, {
          status: 'trial',
          validUntil: 0,
          trialEndDate,
          planType: 'trial',
          notes: notes || `Trial estendido +${days || 7} dias pelo Admin`
        });
      } else if (status === 'suspended' || status === 'blocked') {
        await onAdminUpdateSubscription(sub.userId, {
          status,
          validUntil: 0,
          planType,
          notes: notes || 'Suspenso pelo Admin'
        });
      } else {
        const baseMs = Math.max(now, sub.validUntil || 0);
        const validUntil = days === null ? 0 : baseMs + days * 86400000;
        await onAdminUpdateSubscription(sub.userId, {
          status,
          validUntil,
          planType,
          notes: notes || `${formatPlanName(planType)} atualizado pelo Admin`
        });
      }
      setAdminFeedback(`Plano atualizado para ${sub.userName || sub.userEmail}.`);
    } finally {
      setBusySubId(null);
    }
  };

  const handleSaveAppConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateAppConfig) return;
    setCfgSaving(true);
    setAdminFeedback('');
    try {
      await onUpdateAppConfig({
        pixKey: cfgPixKey.trim(),
        pixKeyType: cfgPixKeyType.trim() || 'E-mail',
        beneficiaryName: cfgBeneficiaryName.trim() || 'MARQEI',
        beneficiaryCity: cfgBeneficiaryCity.trim() || 'SAO PAULO',
        supportWhatsApp: cfgSupportWa.replace(/\D/g, ''),
        monthlyPrice: parseFloat(cfgMonthly.replace(',', '.')) || 29.9,
        yearlyPrice: parseFloat(cfgYearly.replace(',', '.')) || 197.0,
        businessMonthlyPrice: parseFloat(cfgBusinessMonthly.replace(',', '.')) || 49.9,
        businessYearlyPrice: parseFloat(cfgBusinessYearly.replace(',', '.')) || 397.0,
        trialDays: Math.max(1, parseInt(cfgTrialDays, 10) || 7),
        instructions: cfgInstructions.trim(),
        updatedAt: Date.now()
      });
      setAdminFeedback('Configurações de Pix e Planos salvas no Firestore!');
    } finally {
      setCfgSaving(false);
    }
  };

  const supportLink = `https://wa.me/${appConfig.supportWhatsApp}?text=${encodeURIComponent(
    `Olá, sou o dono do MARQEI (${businessName}) e estou enviando o comprovante da minha assinatura.`
  )}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl w-full max-w-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto border border-[#D6D6DC]">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold">
              ★
            </div>
            <div>
              <h3 className="font-bold text-[#0F0F12] text-base">
                {isAdmin ? 'Painel do Dono (Admin)' : 'Painel do Dono'}
              </h3>
              <p className="text-xs text-[#4A4A56]">
                {isAdmin
                  ? 'Gerencie assinantes Individual/Business, valores Pix e seu negócio.'
                  : 'Gestão do negócio e assinatura MARQEI via Pix.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 p-3.5 rounded-2xl bg-[#FFF0E2] border border-[#FF7A1A]/30 text-xs text-[#8A3400] flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-[#D95500] shrink-0 mt-0.5" />
          <div>
            <strong className="block font-bold">Acesso exclusivo do Dono</strong>
            <span>
              Este painel e os dados financeiros são restritos à conta de Dono. Profissionais não visualizam esta área.
            </span>
          </div>
        </div>

        {isAdmin && (
          <div className="grid grid-cols-3 gap-2 mt-4">
            <button
              type="button"
              onClick={() => setActiveSection('subscribers')}
              className={`min-h-[40px] px-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeSection === 'subscribers'
                  ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                  : 'bg-[#F6F6F8] text-[#0F0F12] border-[#D6D6DC]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Assinantes ({filteredSubs.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('pixConfig')}
              className={`min-h-[40px] px-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeSection === 'pixConfig'
                  ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                  : 'bg-[#F6F6F8] text-[#0F0F12] border-[#D6D6DC]'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Config. Pix</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('business')}
              className={`min-h-[40px] px-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeSection === 'business'
                  ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                  : 'bg-[#F6F6F8] text-[#0F0F12] border-[#D6D6DC]'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Meu Negócio</span>
            </button>
          </div>
        )}

        {adminFeedback && (
          <div className="mt-4 p-3 rounded-xl bg-[#E5F7EC] border border-[#0F7838]/20 text-xs font-semibold text-[#094820] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{adminFeedback}</span>
          </div>
        )}

        {/* SEÇÃO ADMIN: ASSINANTES */}
        {isAdmin && activeSection === 'subscribers' && (
          <div className="mt-5 space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-[#4A4A56] absolute left-3.5 top-3" />
              <input
                type="text"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                placeholder="Buscar por nome, e-mail ou UID..."
                className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A]"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {[
                { id: 'all', label: 'Todos' },
                { id: 'pending', label: 'Avisou Pix' },
                { id: 'trial', label: 'Trial' },
                { id: 'active', label: 'Ativos' },
                { id: 'suspended', label: 'Bloqueados' }
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSubFilter(f.id as typeof subFilter)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                    subFilter === f.id
                      ? 'bg-[#0F0F12] text-white border-[#0F0F12]'
                      : 'bg-white text-[#26262E] border-[#D6D6DC]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredSubs.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#F6F6F8] border border-[#D6D6DC] text-center text-xs text-[#4A4A56]">
                Nenhum assinante encontrado com os filtros atuais.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredSubs.map((sub) => {
                  const isBus = isBusinessPlan(sub);
                  const isSusp = isSubscriptionSuspended(sub);
                  const isExp = isSubscriptionExpired(sub);
                  const remTrialDays = getRemainingTrialDays(sub);
                  const validText =
                    sub.status === 'trial'
                      ? sub.trialEndDate > 0
                        ? isExp
                          ? `Teste expirado em ${new Date(sub.trialEndDate).toLocaleDateString('pt-BR')}`
                          : `Teste até ${new Date(sub.trialEndDate).toLocaleDateString('pt-BR')} (${remTrialDays}d)`
                        : '-'
                      : sub.validUntil && sub.validUntil > 0
                      ? new Date(sub.validUntil).toLocaleDateString('pt-BR')
                      : sub.status === 'active'
                      ? 'Vitalício'
                      : '-';
                  const displayStatus = isSusp
                    ? 'SUSPENSO'
                    : isExp
                    ? 'EXPIRADO'
                    : sub.status.toUpperCase();
                  return (
                    <div
                      key={sub.userId}
                      className="p-4 rounded-2xl bg-white border border-[#D6D6DC] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-bold text-[#0F0F12] truncate">
                              {sub.userName || 'Sem nome'}
                            </p>
                            {isBus && (
                              <span className="text-[10px] font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 uppercase">
                                Business
                              </span>
                            )}
                            {sub.paymentReported && (
                              <span className="text-[10px] font-extrabold text-[#D95500] bg-[#FFF0E2] px-2 py-0.5 rounded-md uppercase">
                                Pix Informado
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#4A4A56] truncate">{sub.userEmail}</p>
                          <p className="text-[11px] text-[#4A4A56] mt-0.5 tabular-nums">
                            {formatPlanName(sub.planType)} · Status: <strong className={isSusp || isExp ? 'text-[#C62828]' : 'text-[#0F0F12]'}>{displayStatus}</strong> · Validade: {validText}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={busySubId === sub.userId}
                          onClick={() => handleGrantPlan(sub, 'business_mensal', 30)}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          Business Mensal +30d
                        </button>
                        <button
                          type="button"
                          disabled={busySubId === sub.userId}
                          onClick={() => handleGrantPlan(sub, 'business_anual', 365)}
                          className="px-2.5 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          Business Anual +365d
                        </button>
                        <button
                          type="button"
                          disabled={busySubId === sub.userId}
                          onClick={() => handleGrantPlan(sub, 'business_vitalicio', null)}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          Business Vitalício
                        </button>
                        <button
                          type="button"
                          disabled={busySubId === sub.userId}
                          onClick={() => handleGrantPlan(sub, 'mensal', 30)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0F7838] hover:bg-[#094820] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          Individual +30d
                        </button>
                        <button
                          type="button"
                          disabled={busySubId === sub.userId}
                          onClick={() => handleGrantPlan(sub, 'anual', 365)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#FF7A1A] hover:bg-[#D95500] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          Individual +365d
                        </button>
                        <button
                          type="button"
                          disabled={busySubId === sub.userId}
                          onClick={() =>
                            handleGrantPlan(
                              sub,
                              'trial',
                              7,
                              'trial',
                              'Trial estendido +7 dias pelo Admin'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#F6F6F8] hover:bg-gray-200 border border-[#D6D6DC] text-[#0F0F12] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          +7d Trial
                        </button>
                        <button
                          type="button"
                          disabled={busySubId === sub.userId}
                          onClick={() =>
                            handleGrantPlan(
                              sub,
                              sub.planType || 'mensal',
                              isSusp ? 30 : 0,
                              isSusp ? 'active' : 'suspended',
                              isSusp
                                ? 'Desbloqueado pelo Admin'
                                : 'Suspenso pelo Admin'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#FDE8E8] hover:bg-red-100 text-[#C62828] text-[11px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          {isSusp ? 'Desbloquear' : 'Suspender'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SEÇÃO ADMIN: CONFIGURAR PIX E PLANOS */}
        {isAdmin && activeSection === 'pixConfig' && (
          <form onSubmit={handleSaveAppConfig} className="mt-5 space-y-3.5 bg-[#F6F6F8] p-4 rounded-2xl border border-[#D6D6DC]">
            <h4 className="text-xs font-bold text-[#0F0F12] uppercase">
              Configuração Global de Cobrança Pix
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#26262E] mb-1">Chave Pix</label>
                <input
                  type="text"
                  required
                  value={cfgPixKey}
                  onChange={(e) => setCfgPixKey(e.target.value)}
                  className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs text-[#0F0F12]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#26262E] mb-1">Tipo da Chave</label>
                <input
                  type="text"
                  value={cfgPixKeyType}
                  onChange={(e) => setCfgPixKeyType(e.target.value)}
                  className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs text-[#0F0F12]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#26262E] mb-1">Beneficiário</label>
                <input
                  type="text"
                  value={cfgBeneficiaryName}
                  onChange={(e) => setCfgBeneficiaryName(e.target.value)}
                  className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs text-[#0F0F12]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#26262E] mb-1">Cidade</label>
                <input
                  type="text"
                  value={cfgBeneficiaryCity}
                  onChange={(e) => setCfgBeneficiaryCity(e.target.value)}
                  className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs text-[#0F0F12]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#26262E] mb-1">Individual Mensal</label>
                <input
                  type="text"
                  value={cfgMonthly}
                  onChange={(e) => setCfgMonthly(e.target.value)}
                  className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#26262E] mb-1">Individual Anual</label>
                <input
                  type="text"
                  value={cfgYearly}
                  onChange={(e) => setCfgYearly(e.target.value)}
                  className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-blue-800 mb-1">Business Mensal</label>
                <input
                  type="text"
                  value={cfgBusinessMonthly}
                  onChange={(e) => setCfgBusinessMonthly(e.target.value)}
                  className="w-full bg-white border border-blue-300 rounded-xl px-3 py-2 text-xs font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-blue-800 mb-1">Business Anual</label>
                <input
                  type="text"
                  value={cfgBusinessYearly}
                  onChange={(e) => setCfgBusinessYearly(e.target.value)}
                  className="w-full bg-white border border-blue-300 rounded-xl px-3 py-2 text-xs font-bold tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-[#26262E] mb-1">WhatsApp Suporte</label>
                <input
                  type="text"
                  value={cfgSupportWa}
                  onChange={(e) => setCfgSupportWa(e.target.value)}
                  className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#26262E] mb-1">Dias de Trial</label>
                <input
                  type="number"
                  min="1"
                  max="90"
                  value={cfgTrialDays}
                  onChange={(e) => setCfgTrialDays(e.target.value)}
                  className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#26262E] mb-1">Instruções</label>
              <textarea
                rows={2}
                value={cfgInstructions}
                onChange={(e) => setCfgInstructions(e.target.value)}
                className="w-full bg-white border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={cfgSaving}
              className="w-full py-2.5 bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-xs rounded-xl transition cursor-pointer disabled:opacity-50"
            >
              {cfgSaving ? 'Salvando...' : 'Salvar Configuração Pix & Preços'}
            </button>
          </form>
        )}

        {/* SEÇÃO PADRÃO: DADOS DO MEU NEGÓCIO & PIX */}
        {(!isAdmin || activeSection === 'business') && (
          <div className="mt-5 space-y-5">
            <form onSubmit={handleSaveSettings} className="space-y-3.5 bg-[#F6F6F8] p-4 rounded-2xl border border-[#D6D6DC]/70">
              <h4 className="text-xs font-bold text-[#0F0F12] uppercase flex items-center gap-1.5">
                <Store className="w-4 h-4 text-[#FF7A1A]" />
                <span>Dados do Meu Negócio</span>
              </h4>

              <div>
                <label className="block text-xs font-medium text-[#26262E] mb-1">Nome do Estabelecimento</label>
                <input
                  type="text"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full bg-white border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#26262E] mb-1">Subtítulo do Cabeçalho</label>
                <input
                  type="text"
                  value={businessSubtitle}
                  onChange={(e) => setBusinessSubtitle(e.target.value)}
                  className="w-full bg-white border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#26262E] mb-1">Antecedência de Lembrete (min)</label>
                <input
                  type="number"
                  min="5"
                  max="180"
                  step="5"
                  value={reminderMinutes}
                  onChange={(e) => setReminderMinutes(e.target.value)}
                  className="w-24 bg-white border border-[#D6D6DC] text-[#0F0F12] rounded-xl px-3 py-2 text-xs tabular-nums focus:outline-none focus:border-[#FF7A1A]"
                />
              </div>

              {savedSuccess && (
                <div className="p-2 bg-[#E5F7EC] rounded-xl text-xs text-[#094820] flex items-center gap-1.5 font-semibold">
                  <Check className="w-4 h-4" />
                  <span>Configurações salvas!</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Salvar Alterações
              </button>
            </form>

            <div className="bg-[#FFF0E2]/50 p-4 rounded-2xl border border-[#FF7A1A]/30 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#0F0F12] uppercase flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[#FF7A1A]" />
                  <span>Assinatura Pix</span>
                </h4>
                <span className="text-xs font-bold text-[#0F7838]">
                  {formatPlanName(subscription.planType)} · {subscription.status === 'active' ? 'Ativo' : 'Trial'}
                </span>
              </div>

              <div className="p-3 bg-white rounded-xl border border-[#D6D6DC] text-xs text-[#26262E] space-y-1.5">
                <p>
                  Individual: <strong className="text-[#0F0F12] tabular-nums">{formatMoney(appConfig.monthlyPrice)} /mês</strong> · Business: <strong className="text-blue-700 tabular-nums">{formatMoney(appConfig.businessMonthlyPrice ?? 49.9)} /mês</strong>
                </p>
                <p>
                  Chave Pix ({appConfig.pixKeyType}):{' '}
                  <strong className="text-[#D95500] select-all">{appConfig.pixKey}</strong>
                </p>
                <p>
                  Beneficiário: <strong className="text-[#0F0F12]">{appConfig.beneficiaryName}</strong> ({appConfig.beneficiaryCity})
                </p>
              </div>

              {reportedMsg && (
                <p className="text-xs font-semibold text-[#0F7838]">
                  Aviso registrado! Envie o comprovante no WhatsApp para liberação.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleCopyPix}
                  className="py-2.5 px-3 bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copiado!' : 'Copiar Pix'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleReportPix}
                  className="py-2.5 px-3 bg-white hover:bg-gray-50 border border-[#D6D6DC] text-[#0F0F12] font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  Já paguei
                </button>

                <a
                  href={supportLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 bg-[#0F7838] hover:bg-[#094820] text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 text-center"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 pt-3 border-t border-gray-100 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              onToggleRole();
              onClose();
            }}
            className="text-xs text-[#D95500] hover:underline font-bold cursor-pointer"
          >
            Simular visão como Profissional
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-[#F6F6F8] hover:bg-gray-200 text-[#0F0F12] font-bold text-xs rounded-xl cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
