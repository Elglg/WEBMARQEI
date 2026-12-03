import React from 'react';
import { ArrowRight, CheckCircle2, Sparkles, Store } from 'lucide-react';

interface OnboardingWelcomeViewProps {
  userDisplayName: string;
  hasBusinessAccess: boolean;
  planBadgeText: string;
  onStartConfiguration: () => void;
  onDeferConfiguration: () => void;
}

export const OnboardingWelcomeView: React.FC<OnboardingWelcomeViewProps> = ({
  userDisplayName,
  hasBusinessAccess,
  planBadgeText,
  onStartConfiguration,
  onDeferConfiguration
}) => {
  const firstName = (userDisplayName || '').trim().split(/\s+/)[0] || '';

  return (
    <div className="fixed inset-0 z-[45] bg-[#0F0F12] flex items-center justify-center p-5 overflow-y-auto">
      <div className="w-full max-w-md space-y-6 my-auto">
        {/* Brand Header */}
        <div className="flex flex-col items-center gap-3">
          <div className="w-16 h-16 rounded-2xl bg-white p-1.5 shadow-lg shadow-black/30 flex items-center justify-center">
            <img
              src="/icon-512x512.png"
              alt="Logo MARQEI"
              className="w-full h-full object-contain rounded-xl"
            />
          </div>

          <div
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold ${
              hasBusinessAccess
                ? 'bg-[#1D4ED8]/25 text-[#DBEAFE] border border-[#93C5FD]/30'
                : 'bg-[#FF7A1A]/20 text-[#FFF0E2] border border-[#FF7A1A]/30'
            }`}
          >
            <Sparkles
              className={`w-3.5 h-3.5 ${
                hasBusinessAccess ? 'text-[#93C5FD]' : 'text-[#FF7A1A]'
              }`}
            />
            <span>{planBadgeText}</span>
          </div>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-[#D6D6DC]/80 shadow-2xl space-y-5 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#FFF0E2] text-[#D95500] flex items-center justify-center mx-auto">
            <Store className="w-7 h-7" />
          </div>

          <div className="space-y-2.5">
            <h1 className="text-2xl font-extrabold text-[#0F0F12] leading-tight">
              {firstName ? `Bem-vindo ao MARQEI, ${firstName}!` : 'Bem-vindo ao MARQEI!'}
            </h1>
            <p className="text-[15px] leading-relaxed text-[#4A4A56]">
              Vamos configurar seu espaço para você começar a organizar seus atendimentos.
            </p>
          </div>

          <div className="rounded-2xl bg-[#F8F9FA] border border-[#D6D6DC]/60 px-4 py-3 flex items-start gap-2.5 text-left">
            <CheckCircle2 className="w-5 h-5 text-[#D95500] shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed text-[#4A4A56] font-medium">
              {hasBusinessAccess
                ? 'Etapas liberadas no Business: serviços, equipe, informações do espaço e link público.'
                : 'Etapas do Plano Individual: cadastro dos seus serviços e dados do seu espaço.'}
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={onStartConfiguration}
              className="w-full min-h-[52px] rounded-2xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-[15px] flex items-center justify-center gap-2 transition cursor-pointer shadow-sm"
            >
              <span>Configurar meu estabelecimento</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onDeferConfiguration}
              className="w-full min-h-[48px] rounded-2xl bg-white hover:bg-[#F6F6F8] border border-[#D6D6DC] text-[#0F0F12] font-semibold text-sm transition cursor-pointer"
            >
              Fazer isso depois
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
