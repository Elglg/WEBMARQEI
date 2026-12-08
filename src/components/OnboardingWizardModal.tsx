import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Link as LinkIcon,
  Lock,
  Pencil,
  Plus,
  Rocket,
  Scissors,
  Store,
  Users
} from 'lucide-react';
import {
  BusinessSettings,
  Professional,
  ServiceItem
} from '../types/marqei';
import {
  buildBookingUrl,
  formatMoney,
  formatWeeklyScheduleSummary,
  isValidSlug,
  parseWorkingDays,
  resolveBusinessLogoSrc
} from '../utils/marqeiUtils';
import {
  computeDashboardChecklist,
  hasCustomizedBusinessInfo,
  ONBOARDING_STEP_META,
  OnboardingStepId
} from '../utils/onboardingEngine';

interface OnboardingWizardModalProps {
  isOpen: boolean;
  hasBusinessAccess: boolean;
  steps: OnboardingStepId[];
  currentStepIndex: number;
  settings: BusinessSettings;
  services: ServiceItem[];
  professionals: Professional[];
  onStepChange: (nextIndex: number) => void;
  onAddOrEditService: (service: ServiceItem | null) => void;
  onAddOrEditProfessional: (prof: Professional | null) => void;
  onOpenBusinessProfileEditor: () => void;
  onOpenBookingLinkConfigurator: () => void;
  onShareBookingLink: () => void;
  onOpenBusinessUpgrade: (featureName: string) => void;
  onDefer: () => void;
  onComplete: () => void;
}

export const OnboardingWizardModal: React.FC<OnboardingWizardModalProps> = ({
  isOpen,
  hasBusinessAccess,
  steps,
  currentStepIndex,
  settings,
  services,
  professionals,
  onStepChange,
  onAddOrEditService,
  onAddOrEditProfessional,
  onOpenBusinessProfileEditor,
  onOpenBookingLinkConfigurator,
  onShareBookingLink,
  onOpenBusinessUpgrade,
  onDefer,
  onComplete
}) => {
  if (!isOpen || steps.length === 0) return null;

  const safeIndex = Math.max(0, Math.min(steps.length - 1, currentStepIndex));
  const currentStepId = steps[safeIndex];
  const meta = ONBOARDING_STEP_META[currentStepId];
  const progressPct = Math.round(((safeIndex + 1) / steps.length) * 100);
  const isLastStep = safeIndex === steps.length - 1;

  const logoSrc = resolveBusinessLogoSrc(settings.businessLogoBase64);
  const businessCustomized = hasCustomizedBusinessInfo(settings);
  const bookingActiveAndValid =
    Boolean(settings.onlineBookingEnabled) && isValidSlug(settings.bookingSlug || '');
  const shareableUrl = buildBookingUrl(settings.bookingSlug || '', settings.bookingBaseUrl || '');

  const summaryChecklist = computeDashboardChecklist(
    settings,
    services,
    professionals,
    [],
    hasBusinessAccess
  );

  return (
    <div className="fixed inset-0 z-[45] bg-[#F6F6F8] flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-[#D6D6DC]/80 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="max-w-2xl mx-auto space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h1 className="text-base font-extrabold text-[#0F0F12]">Configuração inicial</h1>
              <p className="text-xs text-[#4A4A56] tabular-nums">
                Etapa {safeIndex + 1} de {steps.length} •{' '}
                {hasBusinessAccess ? 'Plano Business' : 'Plano Individual'}
              </p>
            </div>
            <button
              type="button"
              onClick={onDefer}
              className="px-3 py-2 rounded-xl text-xs font-bold text-[#4A4A56] hover:bg-[#F6F6F8] transition cursor-pointer"
            >
              Fazer depois
            </button>
          </div>

          <div className="w-full h-1.5 bg-[#ECECF1] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#FF7A1A] rounded-full transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </header>

      {/* Scrollable Body */}
      <main className="flex-1 overflow-y-auto px-4 py-5">
        <div className="max-w-2xl mx-auto space-y-4">
          <div className="space-y-1 px-0.5">
            <h2 className="text-xl font-extrabold text-[#0F0F12]">{meta.title}</h2>
            <p className="text-sm text-[#4A4A56] leading-relaxed">{meta.subtitle}</p>
          </div>

          {/* STEP 1: SERVICES */}
          {currentStepId === 'SERVICES' && (
            <div className="space-y-3">
              {services.length === 0 ? (
                <div className="bg-white rounded-2xl p-6 border border-[#D6D6DC] text-center space-y-3">
                  <div className="w-13 h-13 rounded-full bg-[#FFF0E2] text-[#D95500] flex items-center justify-center mx-auto">
                    <Scissors className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#0F0F12]">
                      Nenhum serviço cadastrado ainda
                    </h3>
                    <p className="text-xs text-[#4A4A56] leading-relaxed">
                      Comece adicionando seus atendimentos reais com preço e duração. Eles ficarão disponíveis na sua agenda.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddOrEditService(null)}
                    className="w-full min-h-[48px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Cadastrar primeiro serviço</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {services.map((srv) => (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => onAddOrEditService(srv)}
                      className="w-full bg-white rounded-2xl p-4 border border-[#D6D6DC] hover:border-[#FF7A1A]/60 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F0F12] truncate">{srv.name}</p>
                        <p className="text-xs text-[#4A4A56] tabular-nums">
                          {srv.durationMinutes || srv.duration || 30} min • {formatMoney(srv.price)}
                        </p>
                      </div>
                      <Pencil className="w-4 h-4 text-[#D95500] shrink-0" />
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => onAddOrEditService(null)}
                    className="w-full min-h-[48px] rounded-xl border border-[#FF7A1A] bg-white hover:bg-[#FFF0E2]/50 text-[#D95500] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Adicionar outro serviço</span>
                  </button>
                </div>
              )}

              {!hasBusinessAccess && (
                <BusinessTeaserBanner
                  title="Agendamento online e equipe no Plano Business"
                  description="No Plano Individual você gerencia seus serviços, agenda, clientes e financeiro. Para liberar link público e equipe, conheça o Plano Business."
                  onUpgradeClick={() => onOpenBusinessUpgrade('Agendamento por Link')}
                />
              )}
            </div>
          )}

          {/* STEP 2 (Business): PROFESSIONALS */}
          {currentStepId === 'PROFESSIONALS' && (
            <div className="space-y-3">
              {professionals.length === 0 ? (
                <div className="bg-white rounded-2xl p-6 border border-[#D6D6DC] text-center space-y-3">
                  <div className="w-13 h-13 rounded-full bg-[#FFF0E2] text-[#D95500] flex items-center justify-center mx-auto">
                    <Users className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#0F0F12]">
                      Nenhum profissional na equipe ainda
                    </h3>
                    <p className="text-xs text-[#4A4A56] leading-relaxed">
                      Cadastre os profissionais do seu estabelecimento, comissões e e-mail de acesso (opcional). Se você atende sozinho, pode avançar normalmente.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddOrEditProfessional(null)}
                    className="w-full min-h-[48px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Adicionar profissional</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {professionals.map((prof) => (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => onAddOrEditProfessional(prof)}
                      className="w-full bg-white rounded-2xl p-4 border border-[#D6D6DC] hover:border-[#FF7A1A]/60 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: prof.colorHex || '#FF6B00' }}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0F0F12] truncate">{prof.name}</p>
                          <p className="text-xs text-[#4A4A56] truncate">
                            {prof.specialty ? `${prof.specialty} • ` : ''}
                            Comissão {Math.round(prof.commissionPercent || 0)}%
                            {prof.email ? ' • Login ativo' : ''}
                          </p>
                        </div>
                      </div>
                      <Pencil className="w-4 h-4 text-[#D95500] shrink-0" />
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => onAddOrEditProfessional(null)}
                    className="w-full min-h-[48px] rounded-xl border border-[#FF7A1A] bg-white hover:bg-[#FFF0E2]/50 text-[#D95500] font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Adicionar outro profissional</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP: BUSINESS INFO */}
          {currentStepId === 'BUSINESS_INFO' && (
            <div className="space-y-3">
              <div
                className={`bg-white rounded-2xl p-5 border space-y-4 ${
                  businessCustomized ? 'border-[#0F7838]/50' : 'border-[#D6D6DC]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center overflow-hidden shrink-0 ${
                      businessCustomized
                        ? 'bg-[#E5F7EC] text-[#0F7838]'
                        : 'bg-[#FFF0E2] text-[#D95500]'
                    }`}
                  >
                    {logoSrc ? (
                      <img
                        src={logoSrc}
                        alt={settings.businessName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Store className="w-6 h-6" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-bold text-[#0F0F12] truncate">
                      {settings.businessName || 'Meu Negócio'}
                    </p>
                    <p className="text-xs text-[#4A4A56] line-clamp-2">
                      {settings.businessSubtitle || 'Sem frase de apresentação'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onOpenBusinessProfileEditor}
                  className="w-full min-h-[48px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                  <span>
                    {businessCustomized
                      ? 'Alterar nome, subtítulo ou logotipo'
                      : 'Personalizar estabelecimento'}
                  </span>
                </button>
              </div>

              {!hasBusinessAccess && (
                <BusinessTeaserBanner
                  title="Quer atender com equipe e link próprio?"
                  description="Desbloqueie link público personalizado, horários online e login para funcionários no Plano Business."
                  onUpgradeClick={() => onOpenBusinessUpgrade('Equipe e Comissões')}
                />
              )}
            </div>
          )}

          {/* STEP (Business): BOOKING LINK & HOURS */}
          {currentStepId === 'BOOKING_LINK' && (
            <div
              className={`bg-white rounded-2xl p-5 border space-y-4 ${
                bookingActiveAndValid ? 'border-[#0F7838]/50' : 'border-[#D6D6DC]'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                    bookingActiveAndValid
                      ? 'bg-[#E5F7EC] text-[#0F7838]'
                      : 'bg-[#FFF0E2] text-[#D95500]'
                  }`}
                >
                  <LinkIcon className="w-6 h-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm font-bold ${
                      bookingActiveAndValid ? 'text-[#0F7838]' : 'text-[#0F0F12]'
                    }`}
                  >
                    {bookingActiveAndValid
                      ? 'Link público ativo'
                      : 'Link público ainda desativado'}
                  </p>
                  <p className="text-xs text-[#4A4A56] break-all mt-0.5">
                    {bookingActiveAndValid
                      ? `${shareableUrl} • ${formatWeeklyScheduleSummary(
                          parseWorkingDays(settings.bookingWorkingDays || '1,2,3,4,5,6'),
                          settings.bookingStartHour,
                          settings.bookingEndHour,
                          settings.bookingDayHoursJson
                        )}`
                      : 'Configure os dias, horário de abertura/fechamento e publique seu link.'}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={onOpenBookingLinkConfigurator}
                  className="w-full min-h-[48px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <LinkIcon className="w-4 h-4" />
                  <span>
                    {bookingActiveAndValid
                      ? 'Editar horários e link público'
                      : 'Configurar horários e link público'}
                  </span>
                </button>

                {bookingActiveAndValid && shareableUrl && (
                  <button
                    type="button"
                    onClick={onShareBookingLink}
                    className="w-full min-h-[44px] rounded-xl bg-[#FFF0E2] hover:bg-[#ffe4cc] text-[#D95500] font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Copiar link para compartilhar</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* FINAL STEP: SUMMARY */}
          {currentStepId === 'FINISH' && (
            <div className="space-y-3">
              <div className="bg-white rounded-2xl p-5 border border-[#D6D6DC] space-y-3">
                <h3 className="text-sm font-extrabold text-[#0F0F12]">Resumo da configuração</h3>
                <div className="space-y-2">
                  {summaryChecklist.items
                    .filter((item) => item.id !== 'SHARE_BOOKING_LINK')
                    .map((item) => {
                      const targetStep: OnboardingStepId =
                        item.id === 'SERVICES'
                          ? 'SERVICES'
                          : item.id === 'PROFESSIONALS'
                          ? 'PROFESSIONALS'
                          : item.id === 'BOOKING_LINK_AND_HOURS'
                          ? 'BOOKING_LINK'
                          : 'BUSINESS_INFO';

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            const idx = steps.indexOf(targetStep);
                            if (idx >= 0) onStepChange(idx);
                          }}
                          className={`w-full rounded-xl px-3 py-2.5 flex items-center gap-2.5 text-left transition cursor-pointer ${
                            item.completed
                              ? 'bg-[#E5F7EC]/55 hover:bg-[#E5F7EC]'
                              : 'bg-[#F6F6F8] hover:bg-[#ECECF1]'
                          }`}
                        >
                          {item.completed ? (
                            <CheckCircle2 className="w-5 h-5 text-[#0F7838] shrink-0" />
                          ) : (
                            <Circle className="w-5 h-5 text-[#4A4A56] shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-[13px] font-bold text-[#0F0F12]">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-[#4A4A56] truncate">
                              {item.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>

              <div className="rounded-2xl p-4 bg-[#FFF0E2]/70 border border-[#FF7A1A]/30 flex items-center gap-3">
                <Rocket className="w-5 h-5 text-[#D95500] shrink-0" />
                <p className="text-xs text-[#0F0F12] font-medium leading-relaxed">
                  Ao concluir, você verá um guia interativo rápido destacando os principais recursos do seu plano.
                </p>
              </div>

              {!hasBusinessAccess && (
                <BusinessTeaserBanner
                  title="Precisa de link público e equipe?"
                  description="Você pode evoluir para o Plano Business quando quiser sem perder nenhum dado nem refazer esta configuração."
                  onUpgradeClick={() => onOpenBusinessUpgrade('Agendamento por Link')}
                />
              )}
            </div>
          )}
        </div>
      </main>

      {/* Bottom Action Bar */}
      <footer className="bg-white border-t border-[#D6D6DC]/80 px-4 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(15,15,18,0.05)]">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          {safeIndex > 0 && (
            <button
              type="button"
              onClick={() => onStepChange(safeIndex - 1)}
              className="px-4 min-h-[48px] rounded-xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] font-bold text-sm flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => (isLastStep ? onComplete() : onStepChange(safeIndex + 1))}
            className="flex-1 min-h-[48px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <span>{isLastStep ? 'Concluir configuração' : 'Próximo passo'}</span>
            {isLastStep ? <Check className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
          </button>
        </div>
      </footer>
    </div>
  );
};

interface BusinessTeaserBannerProps {
  title: string;
  description: string;
  onUpgradeClick: () => void;
}

const BusinessTeaserBanner: React.FC<BusinessTeaserBannerProps> = ({
  title,
  description,
  onUpgradeClick
}) => (
  <div className="rounded-2xl p-4 bg-[#EFF6FF] border border-[#BFDBFE] space-y-2.5">
    <div className="flex items-center gap-1.5">
      <Lock className="w-4 h-4 text-[#1D4ED8] shrink-0" />
      <p className="text-xs sm:text-[13px] font-bold text-[#1E3A8A]">{title}</p>
    </div>
    <p className="text-xs text-[#1E40AF] leading-relaxed">{description}</p>
    <button
      type="button"
      onClick={onUpgradeClick}
      className="px-4 min-h-[40px] rounded-xl border border-[#2563EB] bg-white hover:bg-[#DBEAFE] text-[#1D4ED8] font-bold text-xs transition cursor-pointer"
    >
      Conhecer plano Business
    </button>
  </div>
);
