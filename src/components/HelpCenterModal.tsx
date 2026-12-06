import React from 'react';
import {
  X,
  Sparkles,
  Lock,
  Play,
  SlidersHorizontal,
  Scissors,
  Calendar,
  DollarSign,
  Users,
  Link as LinkIcon,
  HelpCircle
} from 'lucide-react';
import { DashboardChecklistState } from '../utils/onboardingEngine';

interface HelpCenterModalProps {
  isOpen: boolean;
  hasBusinessAccess: boolean;
  isBusinessTrial?: boolean;
  remainingTrialDays?: number | null;
  checklistState: DashboardChecklistState;
  onClose: () => void;
  onStartTour: () => void;
  onOpenOnboardingWizard: () => void;
  onOpenBusinessUpgrade: (featureName: string) => void;
}

export const HelpCenterModal: React.FC<HelpCenterModalProps> = ({
  isOpen,
  hasBusinessAccess,
  isBusinessTrial = false,
  remainingTrialDays = null,
  checklistState,
  onClose,
  onStartTour,
  onOpenOnboardingWizard,
  onOpenBusinessUpgrade
}) => {
  if (!isOpen) return null;

  const progressLabel =
    checklistState.totalCount > 0
      ? ` (${checklistState.completedCount}/${checklistState.totalCount})`
      : '';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl border border-[#D6D6DC] flex flex-col">
        <div className="sticky top-0 bg-white/95 backdrop-blur-xs z-10 px-6 pt-5 pb-3 border-b border-gray-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center">
              <HelpCircle className="w-5 h-5" />
            </div>
            <h2 className="text-base font-extrabold text-[#0F0F12]">Central de Ajuda e Guia</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] min-w-[38px] rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4">
          {/* Plan Status Banner */}
          <div
            className={`rounded-2xl p-4 border space-y-2.5 ${
              hasBusinessAccess
                ? 'bg-[#EFF6FF] border-[#BFDBFE]'
                : 'bg-[#FFF0E2] border-[#FF7A1A]/30'
            }`}
          >
            <div className="flex items-center gap-2">
              <Sparkles
                className={`w-4 h-4 shrink-0 ${
                  hasBusinessAccess ? 'text-[#1D4ED8]' : 'text-[#D95500]'
                }`}
              />
              <h3
                className={`text-sm font-bold ${
                  hasBusinessAccess ? 'text-[#1E3A8A]' : 'text-[#D95500]'
                }`}
              >
                {hasBusinessAccess
                  ? isBusinessTrial && remainingTrialDays && remainingTrialDays > 0
                    ? `Plano Business (Teste · ${remainingTrialDays}d)`
                    : 'Plano Business Ativo'
                  : 'Plano Individual'}
              </h3>
            </div>

            <p className="text-xs leading-relaxed text-[#4A4A56]">
              {hasBusinessAccess
                ? 'Você tem acesso completo a Agenda, Serviços, Financeiro, Clientes, Equipe com comissões, Login de funcionários e Link Público de Agendamento.'
                : 'Seu plano inclui Agenda, Serviços, Financeiro e Clientes. Recursos comerciais como Equipe e Link Público pertencem ao plano Business.'}
            </p>

            {!hasBusinessAccess && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBusinessUpgrade('Link público e gestão de equipe');
                }}
                className="w-full min-h-[40px] rounded-xl bg-white hover:bg-[#DBEAFE] border border-[#1D4ED8]/45 text-[#1D4ED8] font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Conhecer plano Business</span>
              </button>
            )}
          </div>

          {/* Primary Guide Triggers */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onStartTour}
              className="w-full min-h-[48px] rounded-2xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Iniciar Tour Interativo</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOnboardingWizard();
              }}
              className="w-full min-h-[46px] rounded-2xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Abrir assistente de configuração{progressLabel}</span>
            </button>
          </div>

          {/* Plan-filtered Quick Guide */}
          <div className="space-y-2.5 pt-1">
            <h3 className="text-xs font-extrabold text-[#0F0F12] uppercase tracking-wide">
              Guia Rápido por Funcionalidade
            </h3>

            <GuideRow
              icon={<Scissors className="w-4 h-4 text-[#D95500]" />}
              title="Serviços"
              description="Cadastre nome, preço e duração de cada atendimento para preencher agendamentos automaticamente."
            />
            <GuideRow
              icon={<Calendar className="w-4 h-4 text-[#D95500]" />}
              title="Agenda e Bloqueios"
              description="Veja os horários do dia, confirme ou finalize atendimentos e evite choques de horário."
            />
            <GuideRow
              icon={<DollarSign className="w-4 h-4 text-[#D95500]" />}
              title="Financeiro"
              description="Acompanhe entradas, despesas e fechamentos de conta vinculados aos seus atendimentos."
            />
            <GuideRow
              icon={<Users className="w-4 h-4 text-[#D95500]" />}
              title="Clientes"
              description="Mantenha histórico completo, aniversariantes e contato rápido via WhatsApp."
            />

            {hasBusinessAccess && (
              <>
                <GuideRow
                  icon={<Users className="w-4 h-4 text-[#D95500]" />}
                  title="Equipe, Comissões e Login"
                  description="Adicione profissionais, defina porcentagens de comissão e libere o Modo Equipe por e-mail Google."
                />
                <GuideRow
                  icon={<LinkIcon className="w-4 h-4 text-[#D95500]" />}
                  title="Link Público e Horários"
                  description="Configure dias/horários de atendimento, ative seu link público e aprove solicitações de clientes."
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const GuideRow: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
}> = ({ icon, title, description }) => (
  <div className="rounded-2xl bg-[#F8F9FA] p-3 flex items-start gap-3">
    <div className="w-8 h-8 rounded-full bg-[#FFF0E2] flex items-center justify-center shrink-0 mt-0.5">
      {icon}
    </div>
    <div className="min-w-0">
      <p className="text-xs sm:text-[13px] font-bold text-[#0F0F12]">{title}</p>
      <p className="text-xs text-[#4A4A56] leading-relaxed mt-0.5">{description}</p>
    </div>
  </div>
);
