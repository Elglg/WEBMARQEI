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
  ShieldCheck,
  ArrowLeft,
  AlertTriangle,
  SlidersHorizontal,
  Trash2,
  Ban
} from 'lucide-react';
import { BusinessSettings, SubscriptionData, AppConfigPayment, UserRole } from '../types/marqei';
import {
  formatMoney,
  formatPlanName,
  getRemainingDays,
  isBusinessPlan,
  isBusinessTrialActive,
  isStandardTrialActive,
  isSubscriptionActive,
  isSubscriptionExpired,
  isSubscriptionExpiringSoon,
  isSubscriptionSuspended,
  isTrialActive
} from '../utils/marqeiUtils';
import { KAROL_PROTECTED_UID } from '../services/marqeiService';

type AdminSubFilter =
  | 'all'
  | 'pending'
  | 'business'
  | 'trial_business'
  | 'individual'
  | 'expiring'
  | 'trial'
  | 'blocked';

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
  onAdminGrantPlanAccess?: (
    targetUserId: string,
    params: {
      tier: 'individual' | 'business';
      isTrial: boolean;
      days: number | null;
      isLifetime: boolean;
      notes?: string;
    }
  ) => Promise<void>;
  onAdminSuspendSubscription?: (targetUserId: string, notes?: string) => Promise<void>;
  onAdminUpdateSubscriptionNotes?: (targetUserId: string, notes: string) => Promise<void>;
  onAdminDeleteSubscriptionRecord?: (targetUserId: string) => Promise<void>;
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
  onAdminGrantPlanAccess,
  onAdminSuspendSubscription,
  onAdminUpdateSubscriptionNotes,
  onAdminDeleteSubscriptionRecord,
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
  const [subFilter, setSubFilter] = useState<AdminSubFilter>('all');
  const [busySubId, setBusySubId] = useState<string | null>(null);
  const [adminFeedback, setAdminFeedback] = useState('');
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);

  // Manage subview state
  const [manageTier, setManageTier] = useState<'individual' | 'business'>('individual');
  const [manageIsTrial, setManageIsTrial] = useState(false);
  const [manageIsLifetime, setManageIsLifetime] = useState(false);
  const [manageDaysText, setManageDaysText] = useState('30');
  const [manageNotes, setManageNotes] = useState('');
  const [confirmAction, setConfirmAction] = useState<'suspend' | 'delete' | null>(null);
  const [copiedField, setCopiedField] = useState<'email' | 'uid' | null>(null);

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
    setSelectedSubId(null);
    setConfirmAction(null);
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

  const visibleSubs = useMemo(
    () => allSubscriptions.filter((s) => s.userId !== KAROL_PROTECTED_UID),
    [allSubscriptions]
  );

  const selectedSub = useMemo(
    () => (selectedSubId ? visibleSubs.find((s) => s.userId === selectedSubId) || null : null),
    [visibleSubs, selectedSubId]
  );

  useEffect(() => {
    if (!selectedSub) return;
    const bus = isBusinessPlan(selectedSub);
    const inTrial = isTrialActive(selectedSub) || selectedSub.status === 'trial' || selectedSub.status === 'trial_business';
    const lifetime =
      selectedSub.status === 'active' &&
      (!selectedSub.validUntil || selectedSub.validUntil <= 0);
    setManageTier(bus ? 'business' : 'individual');
    setManageIsTrial(inTrial);
    setManageIsLifetime(!inTrial && lifetime);
    setManageDaysText(inTrial ? '7' : '30');
    setManageNotes(selectedSub.notes || '');
    setConfirmAction(null);
    setCopiedField(null);
  }, [selectedSubId]);

  const metrics = useMemo(() => {
    const emailCounts = new Map<string, number>();
    let activeCount = 0;
    let trialCount = 0;
    let businessCount = 0;
    let businessTrialCount = 0;
    let individualCount = 0;
    let expiringCount = 0;
    let blockedCount = 0;
    let pendingCount = 0;

    for (const s of visibleSubs) {
      const cleanEmail = (s.userEmail || '').trim().toLowerCase();
      if (cleanEmail) {
        emailCounts.set(cleanEmail, (emailCounts.get(cleanEmail) || 0) + 1);
      }
      const act = isSubscriptionActive(s);
      const busTrial = isBusinessTrialActive(s);
      const stdTrial = isStandardTrialActive(s);
      const inTrial = act ? false : busTrial || stdTrial;
      const busPlan = isBusinessPlan(s);

      if (act) activeCount += 1;
      if (inTrial) trialCount += 1;
      if ((act && busPlan) || busTrial) businessCount += 1;
      if (busTrial) businessTrialCount += 1;
      if ((act && !busPlan) || stdTrial) individualCount += 1;
      if (isSubscriptionExpiringSoon(s, 3)) expiringCount += 1;
      if (isSubscriptionSuspended(s) || isSubscriptionExpired(s)) blockedCount += 1;
      if (Boolean(s.paymentReported) || s.status === 'pending') pendingCount += 1;
    }

    return {
      totalCount: visibleSubs.length,
      activeCount,
      trialCount,
      businessCount,
      businessTrialCount,
      individualCount,
      expiringCount,
      blockedCount,
      pendingCount,
      emailCounts
    };
  }, [visibleSubs]);

  const filteredSubs = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return visibleSubs.filter((sub) => {
      const act = isSubscriptionActive(sub);
      const busTrial = isBusinessTrialActive(sub);
      const stdTrial = isStandardTrialActive(sub);
      const busPlan = isBusinessPlan(sub);
      const blocked = isSubscriptionSuspended(sub) || isSubscriptionExpired(sub);

      if (subFilter === 'pending' && !sub.paymentReported && sub.status !== 'pending') return false;
      if (subFilter === 'business' && !((act && busPlan) || busTrial)) return false;
      if (subFilter === 'trial_business' && !busTrial) return false;
      if (subFilter === 'individual' && !((act && !busPlan) || stdTrial)) return false;
      if (subFilter === 'expiring' && !isSubscriptionExpiringSoon(sub, 3)) return false;
      if (subFilter === 'trial' && !(busTrial || stdTrial)) return false;
      if (subFilter === 'blocked' && !blocked) return false;

      if (!q) return true;
      return (
        (sub.userName || '').toLowerCase().includes(q) ||
        (sub.userEmail || '').toLowerCase().includes(q) ||
        (sub.userId || '').toLowerCase().includes(q)
      );
    });
  }, [visibleSubs, subSearch, subFilter]);

  // REGRA DE SEGURANÇA: Somente a conta Admin (becca2julia@gmail.com) acessa o Painel do Dono
  if (!isOpen || !isAdmin || currentRole !== 'dono') return null;

  const handleCopyText = (val: string, field?: 'email' | 'uid') => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    if (field) {
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } else {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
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

  const handleQuickGrant = async (
    sub: SubscriptionData,
    tier: 'individual' | 'business',
    days: number
  ) => {
    if (!onAdminGrantPlanAccess || sub.userId === KAROL_PROTECTED_UID) return;
    setBusySubId(sub.userId);
    setAdminFeedback('');
    try {
      await onAdminGrantPlanAccess(sub.userId, {
        tier,
        isTrial: false,
        days,
        isLifetime: false
      });
      setAdminFeedback(
        `${tier === 'business' ? 'Business' : 'Individual'} (${days}d) liberado para ${
          sub.userName || sub.userEmail || sub.userId
        }.`
      );
    } catch (err: any) {
      setAdminFeedback(
        err?.message || 'Erro ao aplicar plano no Firebase. Verifique sua conexão e permissões.'
      );
    } finally {
      setBusySubId(null);
    }
  };

  const handleApplyManagePlan = async () => {
    if (!selectedSub || !onAdminGrantPlanAccess || selectedSub.userId === KAROL_PROTECTED_UID) return;
    const parsedDays = Math.min(3650, Math.max(1, parseInt(manageDaysText, 10) || (manageIsTrial ? 7 : 30)));
    setBusySubId(selectedSub.userId);
    setAdminFeedback('');
    try {
      await onAdminGrantPlanAccess(selectedSub.userId, {
        tier: manageTier,
        isTrial: manageIsTrial,
        days: manageIsLifetime ? null : parsedDays,
        isLifetime: !manageIsTrial && manageIsLifetime,
        notes: manageNotes.trim() || undefined
      });
      setAdminFeedback(`Plano atualizado para ${selectedSub.userName || selectedSub.userEmail}.`);
    } catch (err: any) {
      setAdminFeedback(
        err?.message || 'Erro ao atualizar plano no Firebase. Verifique sua conexão e permissões.'
      );
    } finally {
      setBusySubId(null);
    }
  };

  const handleSaveNotesOnly = async () => {
    if (!selectedSub || !onAdminUpdateSubscriptionNotes || selectedSub.userId === KAROL_PROTECTED_UID) return;
    setBusySubId(selectedSub.userId);
    setAdminFeedback('');
    try {
      await onAdminUpdateSubscriptionNotes(selectedSub.userId, manageNotes);
      setAdminFeedback('Observação interna salva.');
    } finally {
      setBusySubId(null);
    }
  };

  const handleConfirmSuspend = async () => {
    if (!selectedSub || !onAdminSuspendSubscription || selectedSub.userId === KAROL_PROTECTED_UID) return;
    setBusySubId(selectedSub.userId);
    setAdminFeedback('');
    try {
      await onAdminSuspendSubscription(selectedSub.userId, manageNotes.trim() || undefined);
      setConfirmAction(null);
      setAdminFeedback(`Acesso suspenso para ${selectedSub.userName || selectedSub.userEmail}.`);
    } finally {
      setBusySubId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!selectedSub || !onAdminDeleteSubscriptionRecord || selectedSub.userId === KAROL_PROTECTED_UID) return;
    setBusySubId(selectedSub.userId);
    setAdminFeedback('');
    try {
      await onAdminDeleteSubscriptionRecord(selectedSub.userId);
      setConfirmAction(null);
      setSelectedSubId(null);
      setAdminFeedback('Registro removido da lista de assinantes.');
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

  const formatValidity = (sub: SubscriptionData): string => {
    const isExp = isSubscriptionExpired(sub);
    const rem = getRemainingDays(sub);
    if (sub.status === 'trial' || sub.status === 'trial_business') {
      if (sub.trialEndDate > 0) {
        const dtStr = new Date(sub.trialEndDate).toLocaleDateString('pt-BR');
        return isExp ? `Teste expirado em ${dtStr}` : `Até ${dtStr} (${rem}d)`;
      }
      return '-';
    }
    if (sub.status === 'active') {
      if (sub.validUntil && sub.validUntil > 0) {
        const dtStr = new Date(sub.validUntil).toLocaleDateString('pt-BR');
        return isExp ? `Vencido em ${dtStr}` : `Até ${dtStr} (${rem}d)`;
      }
      return 'Vitalício';
    }
    return '-';
  };

  const parsedPreviewDays = Math.min(
    3650,
    Math.max(1, parseInt(manageDaysText, 10) || (manageIsTrial ? 7 : 30))
  );
  const previewExpiryText =
    !manageIsTrial && manageIsLifetime
      ? 'Vitalício (sem expiração)'
      : new Date(Date.now() + parsedPreviewDays * 86400000).toLocaleDateString('pt-BR');

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-2xl p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto border border-[#D6D6DC]">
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
                  ? 'Gerencie assinantes Individual/Business, Teste Business e valores Pix.'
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
              onClick={() => {
                setActiveSection('subscribers');
                setSelectedSubId(null);
              }}
              className={`min-h-[40px] px-2 rounded-xl text-xs font-bold border inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
                activeSection === 'subscribers'
                  ? 'bg-[#FF7A1A] text-white border-[#FF7A1A]'
                  : 'bg-[#F6F6F8] text-[#0F0F12] border-[#D6D6DC]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Assinantes ({metrics.totalCount})</span>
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
            {selectedSub ? (
              /* SUBVIEW GERENCIAR ASSINANTE */
              <div className="space-y-4">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSubId(null);
                    setConfirmAction(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D95500] hover:underline cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Voltar para lista de assinantes</span>
                </button>

                <div className="p-4 rounded-2xl bg-[#F6F6F8] border border-[#D6D6DC] space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-sm font-extrabold text-[#0F0F12] truncate">
                        {selectedSub.userName || 'Sem nome'}
                      </h4>
                      <p className="text-xs text-[#4A4A56] mt-0.5">
                        Plano atual:{' '}
                        <strong className="text-[#0F0F12]">
                          {formatPlanName(selectedSub.planType, selectedSub.status)}
                        </strong>{' '}
                        · Validade: {formatValidity(selectedSub)}
                      </p>
                      {selectedSub.updatedAt > 0 && (
                        <p className="text-[11px] text-[#4A4A56] mt-0.5 tabular-nums">
                          Atualizado em{' '}
                          {new Date(selectedSub.updatedAt).toLocaleString('pt-BR', {
                            dateStyle: 'short',
                            timeStyle: 'short'
                          })}
                        </p>
                      )}
                    </div>
                  </div>

                  {(() => {
                    const cleanEmail = (selectedSub.userEmail || '').trim().toLowerCase();
                    const dupCount = cleanEmail ? metrics.emailCounts.get(cleanEmail) || 0 : 0;
                    if (dupCount > 1) {
                      return (
                        <div className="p-2.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>
                            Atenção: E-mail duplicado ({dupCount} contas). Confira o UID abaixo antes de aplicar.
                          </span>
                        </div>
                      );
                    }
                    return null;
                  })()}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div className="p-2.5 rounded-xl bg-white border border-[#D6D6DC] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="block text-[10px] font-semibold text-[#4A4A56]">E-mail</span>
                        <span className="text-xs font-semibold text-[#0F0F12] truncate block">
                          {selectedSub.userEmail || '-'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyText(selectedSub.userEmail, 'email')}
                        className="p-1.5 rounded-lg bg-[#F6F6F8] hover:bg-[#FFF0E2] text-[#D95500] shrink-0 cursor-pointer"
                        title="Copiar e-mail"
                      >
                        {copiedField === 'email' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    <div className="p-2.5 rounded-xl bg-white border border-[#D6D6DC] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="block text-[10px] font-semibold text-[#4A4A56]">User ID (UID)</span>
                        <span className="text-xs font-mono text-[#0F0F12] truncate block">
                          {selectedSub.userId}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyText(selectedSub.userId, 'uid')}
                        className="p-1.5 rounded-lg bg-[#F6F6F8] hover:bg-[#FFF0E2] text-[#D95500] shrink-0 cursor-pointer"
                        title="Copiar UID"
                      >
                        {copiedField === 'uid' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Configurador de Plano */}
                <div className="p-4 rounded-2xl border border-[#D6D6DC] space-y-4">
                  <h5 className="text-xs font-extrabold text-[#0F0F12] uppercase">
                    Alterar Plano e Validade
                  </h5>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setManageTier('individual')}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        manageTier === 'individual'
                          ? 'bg-[#FFF0E2] border-[#FF7A1A] text-[#D95500]'
                          : 'bg-[#F6F6F8] border-[#D6D6DC] text-[#0F0F12]'
                      }`}
                    >
                      Individual
                    </button>
                    <button
                      type="button"
                      onClick={() => setManageTier('business')}
                      className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        manageTier === 'business'
                          ? 'bg-blue-50 border-blue-600 text-blue-700'
                          : 'bg-[#F6F6F8] border-[#D6D6DC] text-[#0F0F12]'
                      }`}
                    >
                      Business
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setManageIsTrial(false)}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        !manageIsTrial
                          ? 'bg-[#0F0F12] border-[#0F0F12] text-white'
                          : 'bg-white border-[#D6D6DC] text-[#26262E]'
                      }`}
                    >
                      Assinatura Ativa
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setManageIsTrial(true);
                        setManageIsLifetime(false);
                        if (parseInt(manageDaysText, 10) > 60 || manageDaysText === '30') {
                          setManageDaysText('7');
                        }
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        manageIsTrial
                          ? manageTier === 'business'
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'bg-[#FF7A1A] border-[#FF7A1A] text-white'
                          : 'bg-white border-[#D6D6DC] text-[#26262E]'
                      }`}
                    >
                      {manageTier === 'business' ? 'Teste Business' : 'Teste Grátis'}
                    </button>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-[#26262E]">
                      Duração a partir de hoje
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {[7, 15, 30, 90, 365].map((days) => {
                        const selected = !manageIsLifetime && parseInt(manageDaysText, 10) === days;
                        return (
                          <button
                            key={days}
                            type="button"
                            onClick={() => {
                              setManageIsLifetime(false);
                              setManageDaysText(String(days));
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer tabular-nums ${
                              selected
                                ? 'bg-[#FFF0E2] border-[#FF7A1A] text-[#D95500]'
                                : 'bg-[#F6F6F8] border-[#D6D6DC] text-[#0F0F12]'
                            }`}
                          >
                            {days}d
                          </button>
                        );
                      })}
                      {!manageIsTrial && (
                        <button
                          type="button"
                          onClick={() => setManageIsLifetime(true)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                            manageIsLifetime
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'bg-[#F6F6F8] border-[#D6D6DC] text-[#0F0F12]'
                          }`}
                        >
                          Vitalício
                        </button>
                      )}
                    </div>

                    {!manageIsLifetime && (
                      <div className="flex items-center gap-3 pt-1">
                        <input
                          type="number"
                          min={1}
                          max={3650}
                          value={manageDaysText}
                          onChange={(e) => {
                            setManageIsLifetime(false);
                            setManageDaysText(e.target.value.replace(/\D/g, '').slice(0, 4));
                          }}
                          className="w-24 bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs font-bold text-[#0F0F12] tabular-nums focus:outline-none focus:border-[#FF7A1A]"
                        />
                        <span className="text-xs text-[#4A4A56]">
                          Nova validade: <strong className="text-[#0F0F12]">{previewExpiryText}</strong>
                        </span>
                      </div>
                    )}
                    {manageIsLifetime && !manageIsTrial && (
                      <p className="text-xs text-indigo-700 font-semibold">
                        Nova validade: Vitalício (sem expiração)
                      </p>
                    )}
                  </div>

                  {/* Notas internas */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold text-[#26262E]">
                        Observação interna
                      </label>
                      {onAdminUpdateSubscriptionNotes && (
                        <button
                          type="button"
                          disabled={busySubId === selectedSub.userId}
                          onClick={handleSaveNotesOnly}
                          className="text-[11px] font-bold text-[#D95500] hover:underline cursor-pointer disabled:opacity-50"
                        >
                          Salvar só a nota
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      value={manageNotes}
                      onChange={(e) => setManageNotes(e.target.value)}
                      placeholder="Ex: Pagou Pix anual em 05/12, combinou renovação..."
                      className="w-full bg-[#F6F6F8] border border-[#D6D6DC] rounded-xl px-3 py-2 text-xs text-[#0F0F12] focus:outline-none focus:border-[#FF7A1A] resize-none"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={busySubId === selectedSub.userId}
                    onClick={handleApplyManagePlan}
                    className="w-full min-h-[46px] rounded-2xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm transition cursor-pointer disabled:opacity-50"
                  >
                    {busySubId === selectedSub.userId
                      ? 'Aplicando...'
                      : `Aplicar ${
                          manageIsTrial
                            ? manageTier === 'business'
                              ? 'Teste Business'
                              : 'Teste Individual'
                            : manageTier === 'business'
                            ? 'Plano Business'
                            : 'Plano Individual'
                        }`}
                  </button>
                </div>

                {/* Zona de Suspensão / Remoção */}
                <div className="p-4 rounded-2xl bg-[#FDE8E8]/50 border border-[#C62828]/25 space-y-2.5">
                  {confirmAction === 'suspend' ? (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-[#C62828]">
                        Confirmar suspensão de acesso? Os dados do cliente continuam salvos no banco.
                      </p>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="px-3 py-1.5 rounded-lg bg-white text-xs font-semibold text-[#4A4A56] cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={busySubId === selectedSub.userId}
                          onClick={handleConfirmSuspend}
                          className="px-3 py-1.5 rounded-lg bg-[#C62828] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          Confirmar suspensão
                        </button>
                      </div>
                    </div>
                  ) : confirmAction === 'delete' ? (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-[#C62828]">
                        Remover este documento de assinatura da lista? A conta volta ao estado inicial se logar novamente.
                      </p>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmAction(null)}
                          className="px-3 py-1.5 rounded-lg bg-white text-xs font-semibold text-[#4A4A56] cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={busySubId === selectedSub.userId}
                          onClick={handleConfirmDelete}
                          className="px-3 py-1.5 rounded-lg bg-[#C62828] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                        >
                          Confirmar remoção
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {onAdminSuspendSubscription && (
                        <button
                          type="button"
                          onClick={() => setConfirmAction('suspend')}
                          className="py-2.5 px-3 rounded-xl bg-white hover:bg-red-50 border border-[#C62828]/40 text-[#C62828] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Suspender Acesso (Mantém Dados)</span>
                        </button>
                      )}
                      {onAdminDeleteSubscriptionRecord && (
                        <button
                          type="button"
                          onClick={() => setConfirmAction('delete')}
                          className="py-2.5 px-3 rounded-xl bg-white hover:bg-red-50 border border-[#C62828]/40 text-[#C62828] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remover Registro da Lista</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* LISTA DE ASSINANTES + KPIs + FILTROS */
              <>
                <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                  {[
                    { id: 'all' as AdminSubFilter, label: 'Total', value: metrics.totalCount, tone: 'text-[#0F0F12] bg-[#F6F6F8] border-[#D6D6DC]' },
                    { id: 'business' as AdminSubFilter, label: 'Ativos', value: metrics.activeCount, tone: 'text-[#0F7838] bg-[#E5F7EC] border-[#0F7838]/30' },
                    { id: 'trial' as AdminSubFilter, label: 'Teste', value: metrics.trialCount, tone: 'text-blue-700 bg-blue-50 border-blue-200' },
                    { id: 'expiring' as AdminSubFilter, label: 'Venc. ≤3d', value: metrics.expiringCount, tone: 'text-[#D95500] bg-[#FFF0E2] border-[#FF7A1A]/40' },
                    { id: 'blocked' as AdminSubFilter, label: 'Bloq.', value: metrics.blockedCount, tone: 'text-[#C62828] bg-[#FDE8E8] border-[#C62828]/30' }
                  ].map((kpi) => (
                    <button
                      key={kpi.id}
                      type="button"
                      onClick={() => setSubFilter(kpi.id)}
                      className={`p-2 rounded-xl border text-center cursor-pointer transition hover:opacity-90 ${kpi.tone}`}
                    >
                      <span className="block text-sm sm:text-base font-extrabold tabular-nums">
                        {kpi.value}
                      </span>
                      <span className="block text-[10px] font-bold truncate">{kpi.label}</span>
                    </button>
                  ))}
                </div>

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
                    { id: 'all' as AdminSubFilter, label: `Todos (${metrics.totalCount})`, show: true },
                    { id: 'pending' as AdminSubFilter, label: `⚠️ Pix (${metrics.pendingCount})`, show: metrics.pendingCount > 0 },
                    { id: 'business' as AdminSubFilter, label: `Business (${metrics.businessCount})`, show: true },
                    { id: 'trial_business' as AdminSubFilter, label: `Teste Business (${metrics.businessTrialCount})`, show: true },
                    { id: 'individual' as AdminSubFilter, label: `Individual (${metrics.individualCount})`, show: true },
                    { id: 'expiring' as AdminSubFilter, label: `Vencendo ≤3d (${metrics.expiringCount})`, show: true },
                    { id: 'trial' as AdminSubFilter, label: `Em Teste (${metrics.trialCount})`, show: true },
                    { id: 'blocked' as AdminSubFilter, label: `Bloqueados (${metrics.blockedCount})`, show: true }
                  ]
                    .filter((f) => f.show)
                    .map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setSubFilter(f.id)}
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
                      const isBusTrial = isBusinessTrialActive(sub);
                      const isSusp = isSubscriptionSuspended(sub);
                      const isExp = isSubscriptionExpired(sub);
                      const expiringSoon = isSubscriptionExpiringSoon(sub, 3);
                      const remDays = getRemainingDays(sub);
                      const validText = formatValidity(sub);
                      const cleanEmail = (sub.userEmail || '').trim().toLowerCase();
                      const emailDupCount = cleanEmail ? metrics.emailCounts.get(cleanEmail) || 0 : 0;

                      const displayStatus = isSusp
                        ? 'SUSPENSO'
                        : isExp
                        ? 'EXPIRADO'
                        : sub.status === 'trial_business'
                        ? 'TESTE BUSINESS'
                        : sub.status.toUpperCase();

                      return (
                        <div
                          key={sub.userId}
                          className="p-4 rounded-2xl bg-white border border-[#D6D6DC] space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="text-sm font-bold text-[#0F0F12] truncate">
                                  {sub.userName || 'Sem nome'}
                                </p>
                                {isBusTrial ? (
                                  <span className="text-[10px] font-extrabold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md border border-indigo-200 uppercase">
                                    Teste Business
                                  </span>
                                ) : isBus ? (
                                  <span className="text-[10px] font-extrabold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200 uppercase">
                                    Business
                                  </span>
                                ) : null}
                                {sub.paymentReported && (
                                  <span className="text-[10px] font-extrabold text-[#D95500] bg-[#FFF0E2] px-2 py-0.5 rounded-md uppercase">
                                    Pix Informado
                                  </span>
                                )}
                                {expiringSoon && (
                                  <span className="text-[10px] font-extrabold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md uppercase tabular-nums">
                                    Vence em {remDays}d
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-[#4A4A56] truncate">{sub.userEmail}</p>
                              {emailDupCount > 1 && (
                                <p className="text-[11px] font-bold text-amber-800 mt-0.5">
                                  E-mail duplicado ({emailDupCount}x) · ID: {sub.userId.slice(0, 8)}...
                                </p>
                              )}
                              <p className="text-[11px] text-[#4A4A56] mt-0.5 tabular-nums">
                                {formatPlanName(sub.planType, sub.status)} · Status:{' '}
                                <strong className={isSusp || isExp ? 'text-[#C62828]' : 'text-[#0F0F12]'}>
                                  {displayStatus}
                                </strong>{' '}
                                · {validText}
                              </p>
                              {sub.notes && (
                                <p className="text-[11px] text-[#4A4A56] italic mt-1 line-clamp-1">
                                  Nota: {sub.notes}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={busySubId === sub.userId}
                              onClick={() => handleQuickGrant(sub, 'individual', 30)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#0F7838] hover:bg-[#094820] text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              Individual 30d
                            </button>
                            <button
                              type="button"
                              disabled={busySubId === sub.userId}
                              onClick={() => handleQuickGrant(sub, 'business', 30)}
                              className="px-2.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              Business 30d
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedSubId(sub.userId)}
                              className="px-3 py-1.5 rounded-lg bg-[#F6F6F8] hover:bg-[#ECECF2] border border-[#D6D6DC] text-[#0F0F12] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <SlidersHorizontal className="w-3 h-3" />
                              <span>Gerenciar</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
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
                  {formatPlanName(subscription.planType, subscription.status)} ·{' '}
                  {subscription.status === 'active'
                    ? 'Ativo'
                    : subscription.status === 'trial_business'
                    ? 'Teste Business'
                    : 'Trial'}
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
                  onClick={() => handleCopyText(appConfig.pixKey)}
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
