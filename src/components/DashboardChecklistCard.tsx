import React from 'react';
import {
  CheckCircle2,
  Circle,
  ChevronRight,
  Sparkles,
  Lock
} from 'lucide-react';
import {
  ChecklistItemId,
  DashboardChecklistState
} from '../utils/onboardingEngine';

interface DashboardChecklistCardProps {
  state: DashboardChecklistState;
  onItemClick: (itemId: ChecklistItemId) => void;
  onResumeWizard: () => void;
  onDismissChecklist: () => void;
  onOpenBusinessUpgrade: () => void;
}

export const DashboardChecklistCard: React.FC<DashboardChecklistCardProps> = ({
  state,
  onItemClick,
  onResumeWizard,
  onDismissChecklist,
  onOpenBusinessUpgrade
}) => {
  if (state.dismissed) return null;

  const progressPct =
    state.totalCount > 0 ? Math.round((state.completedCount / state.totalCount) * 100) : 0;

  return (
    <div
      data-tour-id="CHECKLIST_CARD"
      className={`bg-white rounded-2xl p-4 sm:p-5 border space-y-3.5 ${
        state.allCompleted ? 'border-[#0F7838]/40' : 'border-[#D6D6DC]'
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-extrabold text-[#0F0F12]">
            Primeiros passos no MARQEI
          </h2>
          <p className="text-xs text-[#4A4A56] mt-0.5">
            {state.allCompleted
              ? 'Configuração concluída!'
              : `${state.completedCount} de ${state.totalCount} etapas reais concluídas`}
          </p>
        </div>

        <span
          className={`px-2.5 py-1 rounded-xl text-xs font-extrabold tabular-nums shrink-0 ${
            state.allCompleted
              ? 'bg-[#E5F7EC] text-[#0F7838]'
              : 'bg-[#FFF0E2] text-[#D95500]'
          }`}
        >
          {state.completedCount}/{state.totalCount}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-1.5 bg-[#ECECF1] rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            state.allCompleted ? 'bg-[#0F7838]' : 'bg-[#FF7A1A]'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Dynamic DB-backed items */}
      <div className="space-y-2">
        {state.items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onItemClick(item.id)}
            className={`w-full min-h-[48px] rounded-xl px-3 py-2.5 flex items-center gap-2.5 text-left transition cursor-pointer ${
              item.completed
                ? 'bg-[#E5F7EC]/50 hover:bg-[#E5F7EC]/80'
                : 'bg-[#F6F6F8] hover:bg-[#ECECF1]'
            }`}
          >
            {item.completed ? (
              <CheckCircle2 className="w-5 h-5 text-[#0F7838] shrink-0" />
            ) : (
              <Circle className="w-5 h-5 text-[#D95500] shrink-0" />
            )}

            <div className="flex-1 min-w-0">
              <p
                className={`text-xs sm:text-[13px] font-bold text-[#0F0F12] truncate ${
                  item.completed ? 'line-through opacity-80' : ''
                }`}
              >
                {item.title}
              </p>
              <p className="text-[11px] text-[#4A4A56] truncate">{item.description}</p>
            </div>

            <span
              className={`px-2 py-1 rounded-lg bg-white text-[11px] font-bold inline-flex items-center gap-0.5 shrink-0 ${
                item.completed ? 'text-[#4A4A56]' : 'text-[#D95500]'
              }`}
            >
              <span>{item.actionLabel}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>
        ))}
      </div>

      {/* Footer Actions */}
      {state.allCompleted ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onDismissChecklist}
            className="px-3 py-2 rounded-xl text-xs font-bold text-[#0F7838] hover:bg-[#E5F7EC] transition cursor-pointer"
          >
            Ocultar checklist
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onResumeWizard}
          className="w-full min-h-[44px] rounded-xl border border-[#FF7A1A] hover:bg-[#FFF0E2]/60 text-[#D95500] font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Abrir assistente passo a passo</span>
        </button>
      )}

      {/* Business Upgrade Footer (Individual only) */}
      {!state.hasBusinessAccess && (
        <button
          type="button"
          onClick={onOpenBusinessUpgrade}
          className="w-full rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] px-3 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer"
        >
          <span className="flex items-center gap-2 min-w-0">
            <Lock className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
            <span className="text-xs font-semibold text-[#1E3A8A] truncate">
              Quer link público e gestão de equipe?
            </span>
          </span>
          <span className="text-xs font-extrabold text-[#1D4ED8] shrink-0">
            Ver Business
          </span>
        </button>
      )}
    </div>
  );
};
