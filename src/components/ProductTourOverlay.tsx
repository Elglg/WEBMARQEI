import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from 'lucide-react';
import { TourStepSpec } from '../utils/onboardingEngine';

interface ProductTourOverlayProps {
  isActive: boolean;
  steps: TourStepSpec[];
  currentStepIndex: number;
  onNext: () => void;
  onPrevious: () => void;
  onSkip: () => void;
  onComplete: () => void;
}

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export const ProductTourOverlay: React.FC<ProductTourOverlayProps> = ({
  isActive,
  steps,
  currentStepIndex,
  onNext,
  onPrevious,
  onSkip,
  onComplete
}) => {
  const [targetRect, setTargetRect] = useState<HighlightRect | null>(null);
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });

  const safeIndex = Math.max(0, Math.min(steps.length - 1, currentStepIndex));
  const currentStep = steps[safeIndex];

  useEffect(() => {
    if (!isActive || !currentStep) return;

    const measure = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      const el = document.querySelector(`[data-tour-id="${currentStep.targetId}"]`);
      if (!el) {
        setTargetRect(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) {
        setTargetRect(null);
        return;
      }
      const pad = 6;
      setTargetRect({
        top: Math.max(4, rect.top - pad),
        left: Math.max(4, rect.left - pad),
        width: rect.width + pad * 2,
        height: rect.height + pad * 2
      });
    };

    const el = document.querySelector(`[data-tour-id="${currentStep.targetId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    }

    const t1 = setTimeout(measure, 120);
    const t2 = setTimeout(measure, 360);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [isActive, currentStep]);

  if (!isActive || !currentStep || steps.length === 0) return null;

  const isLastStep = safeIndex === steps.length - 1;

  // Position tooltip above or below highlight box intelligently
  const tooltipEstimatedHeight = 250;
  let cardStyle: React.CSSProperties = {
    left: '50%',
    transform: 'translateX(-50%)',
    bottom: '88px'
  };

  if (targetRect) {
    const spaceBelow = viewport.h - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;
    if (spaceBelow >= tooltipEstimatedHeight) {
      cardStyle = {
        left: '50%',
        transform: 'translateX(-50%)',
        top: `${Math.min(viewport.h - tooltipEstimatedHeight - 16, targetRect.top + targetRect.height + 12)}px`
      };
    } else if (spaceAbove >= tooltipEstimatedHeight) {
      cardStyle = {
        left: '50%',
        transform: 'translateX(-50%)',
        bottom: `${Math.min(viewport.h - 24, viewport.h - targetRect.top + 12)}px`
      };
    }
  }

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true">
      {/* Backdrop + Spotlight Cutout */}
      {targetRect ? (
        <div
          className="fixed rounded-2xl border-2 border-[#FF7A1A] pointer-events-none transition-all duration-200"
          style={{
            top: targetRect.top,
            left: targetRect.left,
            width: targetRect.width,
            height: targetRect.height,
            boxShadow: '0 0 0 9999px rgba(15, 15, 18, 0.74)'
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-[#0F0F12]/75" />
      )}

      {/* Click blocker on overlay */}
      <div className="fixed inset-0" onClick={(e) => e.stopPropagation()} />

      {/* Tooltip Card */}
      <div
        style={cardStyle}
        className="fixed w-[calc(100%-2rem)] max-w-md bg-white rounded-3xl p-5 shadow-2xl border border-[#D6D6DC] space-y-3.5 z-[85]"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-1 rounded-full bg-[#FFF0E2] text-[#D95500] text-xs font-extrabold tabular-nums">
              {safeIndex + 1} de {steps.length}
            </span>
            {currentStep.businessBadge && (
              <span className="px-2.5 py-1 rounded-full bg-[#DBEAFE] text-[#1D4ED8] text-[10.5px] font-bold inline-flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                <span>{currentStep.businessBadge}</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onSkip}
            aria-label="Fechar guia"
            className="w-8 h-8 rounded-full text-[#4A4A56] hover:bg-gray-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h3 className="text-base sm:text-lg font-extrabold text-[#0F0F12]">
            {currentStep.title}
          </h3>
          <p className="text-xs sm:text-[13.5px] text-[#4A4A56] leading-relaxed">
            {currentStep.description}
          </p>
        </div>

        {/* Step dots */}
        <div className="flex items-center gap-1.5">
          {steps.map((s, idx) => (
            <span
              key={s.id}
              className={`h-1.5 rounded-full transition-all ${
                idx === safeIndex
                  ? 'w-5 bg-[#FF7A1A]'
                  : idx < safeIndex
                  ? 'w-1.5 bg-[#FF7A1A]/45'
                  : 'w-1.5 bg-[#D6D6DC]'
              }`}
            />
          ))}
        </div>

        {/* Footer controls */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onSkip}
            className="px-2 py-2 text-xs font-semibold text-[#4A4A56] hover:text-[#0F0F12] cursor-pointer"
          >
            Pular guia
          </button>

          <div className="flex items-center gap-2">
            {safeIndex > 0 && (
              <button
                type="button"
                onClick={onPrevious}
                className="px-3 min-h-[38px] rounded-xl border border-[#D6D6DC] bg-white hover:bg-[#F6F6F8] text-[#0F0F12] font-semibold text-xs inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Voltar</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => (isLastStep ? onComplete() : onNext())}
              className="px-4 min-h-[38px] rounded-xl bg-[#FF7A1A] hover:bg-[#D95500] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>{isLastStep ? 'Concluir' : 'Próximo'}</span>
              {isLastStep ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <ArrowRight className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
